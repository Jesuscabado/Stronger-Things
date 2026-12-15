import { hasFeature } from "../../../server/src/shared/features.js";
import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Stage, Layer, Rect, Line, Group, Text, Image as KonvaImage } from "react-konva";
import { TILE_CATALOG, TILE_DEFAULT, TOKEN_IMAGES } from "../utils/tileCatalog.js";
import { mapsApi } from "../api/maps.js";
import { sessionsApi } from "../api/sessions.js";
import { monstersApi } from "../api/monsters.js";
import { objectsApi } from "../api/objects.js";
import { useAuth } from "../context/AuthContext.jsx";
import PropsLayer from "../components/maps/PropsLayer.jsx";
import DecorPanel from "../components/maps/DecorPanel.jsx";
import { useAssetPack } from "../hooks/useAssetPack.js";
import { useDecorEditor } from "../hooks/useDecorEditor.js";
import TokenFigure from "../components/maps/TokenFigure.jsx";
import { useMapWatch } from "../hooks/useMapSocket.js";
import { nextRotation } from "../../../server/src/shared/mapProps.js";
import MapSizePicker from "../components/maps/MapSizePicker.jsx";
import SavedTokensPanel from "../components/maps/SavedTokensPanel.jsx";
import { tokenFromTemplate } from "../../../server/src/shared/tokenTemplate.js";

const CELL = 32;

const TERRAIN_TILES   = TILE_CATALOG.filter(t => t.category === "terrain");
const WALL_TILES      = TILE_CATALOG.filter(t => t.category === "wall");
const FURNITURE_TILES = TILE_CATALOG.filter(t => t.category === "furniture");

function preloadImages(sources) {
    const [images, setImages] = useState({});
    useEffect(() => {
        if (sources.length === 0) return;
        const loaded = {};
        let pending = sources.length;
        const done = () => { if (--pending === 0) setImages({ ...loaded }); };
        sources.forEach(({ key, src }) => {
            const img = new window.Image();
            img.onload  = () => { loaded[key] = img; done(); };
            img.onerror = done;
            img.src = src;
        });
    }, []);
    return images;
}

/** Precarga las PNGs del catálogo de tiles; devuelve { [tileId]: HTMLImageElement } */
function useTileImages() {
    return preloadImages(
        TILE_CATALOG.filter(t => t.img).map(t => ({ key: t.id, src: t.img }))
    );
}

/** Precarga las imágenes de token; devuelve { [imgPath]: HTMLImageElement } */
function useTokenImages() {
    return preloadImages(
        TOKEN_IMAGES.map(t => ({ key: t.img, src: t.img }))
    );
}

function buildEmptyTerrain(cols, rows) {
    return Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) =>
            r === 0 || r === rows - 1 || c === 0 || c === cols - 1
                ? "wall-stone"
                : "floor-stone"
        )
    );
}

function buildEmptyMap(cols = 20, rows = 15, display = null) {
    return {
        name: "",
        description: "",
        grid: { cols, rows, cellSize: CELL },
        display,
        tileRot: {},
        terrain: buildEmptyTerrain(cols, rows),
        walls: [],
        tokens: [],
        props: []
    };
}

// ─── Main export ──────────────────────────────────────────────────────────────

export default function MapEditorPage() {
    const { user } = useAuth();
    const canMaps = hasFeature(user, "maps");
    if (!canMaps) {
        return (
            <div className="container">
                <div className="scroll-card" style={{ textAlign: "center", padding: "3rem" }}>
                    <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🔒</div>
                    <h1>Acceso restringido</h1>
                    <p style={{ color: "var(--ink-faded)" }}>Un administrador debe habilitarte el acceso a los mapas.</p>
                </div>
            </div>
        );
    }
    return <Editor canAI={hasFeature(user, "ai-maps")} />;
}

// ─── Editor ───────────────────────────────────────────────────────────────────

function Editor({ canAI }) {
    const { user } = useAuth();
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const sessionFromQuery = searchParams.get("session"); // set when coming from a session
    const isNew = !id;

    const [setupDone, setSetupDone] = useState(!isNew); // new maps need name+size first

    const [mapData, setMapData]   = useState(buildEmptyMap());
    const [loading, setLoading]   = useState(!isNew);
    const [error, setError]       = useState("");
    const [success, setSuccess]   = useState("");
    const [saving, setSaving]     = useState(false);
    const [showAI, setShowAI]     = useState(false);
    const [linkedDetail, setLinkedDetail] = useState(null); // { type:"monster"|"object", id }

    const tileImages  = useTileImages();
    const tokenImages = useTokenImages();

    const [activeTab, setActiveTab]       = useState("terrain");
    const [selectedTile, setSelectedTile] = useState("floor-grass");

    const isPainting = useRef(false);
    const stageRef   = useRef(null);

    const [ctxMenu, setCtxMenu] = useState(null); // { tokenId, x, y }
    const [propMenu, setPropMenu] = useState(null); // { propId, x, y }

    const assetPack = useAssetPack();

    // Tokens guardados (pestaña Tokens → Creados), comunes a todos los mapas
    const [tokenMode, setTokenMode]         = useState("new");
    const [templates, setTemplates]         = useState([]);
    const [templatesError, setTemplatesError] = useState("");
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    useEffect(() => {
        mapsApi.templates().then(setTemplates).catch(err => setTemplatesError(err.message));
    }, []);
    const saveTemplate = async (token) => {
        try {
            const saved = await mapsApi.saveTemplate(token);
            setTemplates(prev => [...prev.filter(t => t._id !== saved._id), saved].sort((a, b) => a.name.localeCompare(b.name)));
            flash(`«${saved.name}» guardado en Creados`);
        } catch (err) { setError(err.message); }
    };
    const removeTemplate = async (template) => {
        if (!confirm(`¿Borrar «${template.name}» de Creados? Los tokens ya colocados en los mapas no cambian.`)) return;
        try {
            await mapsApi.removeTemplate(template._id);
            setTemplates(prev => prev.filter(t => t._id !== template._id));
            if (selectedTemplate === template._id) setSelectedTemplate(null);
        } catch (err) { setError(err.message); }
    };

    // Si se llega desde una sala en vivo, hay botón para volver a ella
    const returnParams = new URLSearchParams(window.location.search);
    const roomPath = returnParams.get("sala")
        ? `/campaigns/${returnParams.get("campaign")}/sessions/${returnParams.get("sala")}/play`
        : null;

    useMapWatch(!isNew ? id : null, localStorage.getItem("token"), ({ tokenId, x, y }) => {
        setMapData(prev => ({
            ...prev,
            tokens: prev.tokens.map(t => t.id === tokenId ? { ...t, x, y } : t)
        }));
    });

    const flash = (msg) => {
        setSuccess(msg);
        setTimeout(() => setSuccess(""), 2500);
    };

    const decor = useDecorEditor(mapData, setMapData, assetPack, flash);

    // R / Mayús+R en la pestaña Deco: girar el objeto bajo el ratón (o los que se van a colocar)
    // En Suelo y Muebles: girar la casilla bajo el ratón
    const rotateKeyRef = useRef(null);
    rotateKeyRef.current = activeTab === "decor" ? decor.rotateKey : (dir) => rotateTileRef.current?.(dir);
    const rotateTileRef = useRef(null);
    useEffect(() => {
        if (activeTab === "tokens") return;
        const onKey = (e) => {
            if (e.key.toLowerCase() !== "r" || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
            e.preventDefault();
            rotateKeyRef.current(e.shiftKey ? -1 : 1);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [activeTab]);

    useEffect(() => {
        if (!propMenu) return;
        const close = () => setPropMenu(null);
        document.addEventListener("pointerdown", close);
        return () => document.removeEventListener("pointerdown", close);
    }, [Boolean(propMenu)]);

    // Close context menu on any external click
    useEffect(() => {
        if (!ctxMenu) return;
        const close = () => setCtxMenu(null);
        document.addEventListener("pointerdown", close);
        return () => document.removeEventListener("pointerdown", close);
    }, [Boolean(ctxMenu)]);

    useEffect(() => {
        if (isNew) return;
        setLoading(true);
        mapsApi.get(id)
            .then(m => { setMapData(m); setLoading(false); })
            .catch(err => { setError(err.message); setLoading(false); });
    }, [id]);

    const save = async () => {
        if (!mapData.name.trim()) { setError("El mapa necesita un nombre"); return; }
        setSaving(true);
        try {
            if (isNew) {
                const payload = sessionFromQuery
                    ? { ...mapData, session: sessionFromQuery }
                    : mapData;
                const created = await mapsApi.create(payload);
                // If we came from a session page, link the session back to this map
                if (sessionFromQuery) {
                    await sessionsApi.update(sessionFromQuery, { map: created._id });
                }
                flash("Mapa guardado");
                navigate(`/maps/${created._id}/edit`, { replace: true });
            } else {
                const saved = await mapsApi.update(id, mapData);
                setMapData(prev => ({ ...prev, tokens: saved.tokens }));
                flash("Guardado");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    // Giro con el que se pintan las casillas (R sobre una casilla la gira y lo fija)
    const [paintRot, setPaintRot] = useState(0);
    const hoverCell = useRef(null);

    const paintCell = useCallback((col, row, erase) => {
        const tileId = erase ? "floor-stone" : selectedTile;
        const rot = erase ? 0 : paintRot;
        const key = `${col},${row}`;
        setMapData(prev => {
            if (!prev.terrain[row] || prev.terrain[row][col] === undefined) return prev;
            const tileRot = prev.tileRot ?? {};
            if (prev.terrain[row][col] === tileId && (tileRot[key] ?? 0) === rot) return prev; // sin cambios
            const terrain = prev.terrain.map((r, ri) =>
                ri === row ? r.map((c, ci) => ci === col ? tileId : c) : r
            );
            const { [key]: _old, ...rest } = tileRot;
            return { ...prev, terrain, tileRot: rot ? { ...rest, [key]: rot } : rest };
        });
    }, [selectedTile, paintRot]);

    rotateTileRef.current = (dir) => rotateTile(dir);
    const rotateTile = (dir) => {
        const cell = hoverCell.current;
        if (!cell || !mapData.terrain[cell.row]?.[cell.col]) {
            setPaintRot(r => nextRotation(r, dir));
            return;
        }
        const key = `${cell.col},${cell.row}`;
        const next = nextRotation(mapData.tileRot?.[key] ?? 0, dir);
        setPaintRot(next);
        setMapData(prev => {
            const { [key]: _old, ...rest } = prev.tileRot ?? {};
            return { ...prev, tileRot: next ? { ...rest, [key]: next } : rest };
        });
    };

    const cellFromStage = (stage) => {
        const pos = stage.getPointerPosition();
        return {
            col: Math.floor(pos.x / CELL),
            row: Math.floor(pos.y / CELL)
        };
    };

    const handleStageMouseDown = (e) => {
        if (activeTab === "tokens") return;
        const stage = e.target.getStage();
        if (!stage) return;
        if (activeTab === "decor") {
            if (e.evt.button === 0) decor.down(cellFromStage(stage), e.evt.shiftKey);
            return;
        }
        isPainting.current = true;
        const { col, row } = cellFromStage(stage);
        paintCell(col, row, e.evt.shiftKey);
    };

    const handleStageMouseMove = (e) => {
        const hoverStage = e.target.getStage();
        hoverCell.current = hoverStage ? cellFromStage(hoverStage) : null;
        if (activeTab === "decor") {
            const stage = e.target.getStage();
            if (stage) decor.move(cellFromStage(stage));
            return;
        }
        if (!isPainting.current || activeTab === "tokens") return;
        const stage = e.target.getStage();
        if (!stage) return;
        const { col, row } = cellFromStage(stage);
        paintCell(col, row, e.evt.shiftKey);
    };

    const handleStageMouseUp  = () => { isPainting.current = false; decor.up(); };
    const handleStageMouseLeave = () => { handleStageMouseUp(); decor.leave(); hoverCell.current = null; };

    const handleStageContextMenu = (e) => {
        if (activeTab !== "decor") return;
        e.evt.preventDefault();
        const prop = decor.propAt(cellFromStage(e.target.getStage()));
        if (prop) setPropMenu({ propId: prop.id, x: e.evt.clientX, y: e.evt.clientY });
    };

    const handleStageClick = (e) => {
        setCtxMenu(null);
        if (activeTab !== "tokens") return;
        if (e.evt.button !== 0) return;
        const stage = e.target.getStage();
        if (!stage) return;
        const { col, row } = cellFromStage(stage);
        const template = tokenMode === "saved" && templates.find(t => t._id === selectedTemplate);
        if (tokenMode === "saved" && !template) return;
        // Only add if no token occupies this exact cell
        setMapData(prev => {
            if (prev.tokens.some(t => t.x === col && t.y === row)) return prev;
            if (template) {
                return { ...prev, tokens: [...prev.tokens, tokenFromTemplate(template, { x: col, y: row, id: crypto.randomUUID() })] };
            }
            return {
                ...prev,
                tokens: [
                    ...prev.tokens,
                    {
                        id: crypto.randomUUID(),
                        kind: "npc",
                        name: "Token",
                        x: col,
                        y: row,
                        color: "#6b4226",
                        notes: ""
                    }
                ]
            };
        });
    };

    const handleTokenDragEnd = useCallback((tokenId, e) => {
        const { cols, rows } = mapData.grid;
        const newX = Math.max(0, Math.min(cols - 1, Math.round(e.target.x() / CELL)));
        const newY = Math.max(0, Math.min(rows - 1, Math.round(e.target.y() / CELL)));
        e.target.x(newX * CELL);
        e.target.y(newY * CELL);
        setMapData(prev => ({
            ...prev,
            tokens: prev.tokens.map(t => t.id === tokenId ? { ...t, x: newX, y: newY } : t)
        }));
    }, [mapData.grid]);

    const handleTokenContextMenu = useCallback((tokenId, e) => {
        e.evt.preventDefault();
        setCtxMenu({ tokenId, x: e.evt.clientX, y: e.evt.clientY });
    }, []);

    const updateToken = useCallback((updated) => {
        setMapData(prev => ({
            ...prev,
            tokens: prev.tokens.map(t => t.id === updated.id ? updated : t)
        }));
        setCtxMenu(null);
    }, []);

    const deleteToken = useCallback((tokenId) => {
        setMapData(prev => ({ ...prev, tokens: prev.tokens.filter(t => t.id !== tokenId) }));
        setCtxMenu(null);
    }, []);

    const loadAIResult = (generated, meta) => {
        setMapData(prev => ({
            name:        generated.name        || prev.name,
            description: generated.description || prev.description,
            grid:        generated.grid        || prev.grid,
            terrain:     generated.terrain     || prev.terrain,
            walls:       generated.walls       ?? prev.walls,
            tokens:      generated.tokens      ?? prev.tokens,
            props:       [], // la decoración era del mapa anterior
            tileRot:     {},
            display:     meta?.display ?? null,
            aiMeta:      meta ? { prompt: meta.prompt, style: meta.style } : prev.aiMeta
        }));
        setShowAI(false);
        flash("Mapa generado — revisa y guarda cuando quieras");
    };

    // New map: ask for name + size (or AI generation) before opening the canvas
    if (!setupDone) {
        return (
            <MapSetup
                canAI={canAI}
                sessionFromQuery={sessionFromQuery}
                onStart={(name, { cols, rows, display }) => {
                    setMapData({ ...buildEmptyMap(cols, rows, display), name });
                    setSetupDone(true);
                }}
                onStartFromAI={(generated, meta) => {
                    const cols = generated.grid?.cols ?? 20;
                    const rows = generated.grid?.rows ?? 15;
                    setMapData({
                        name:        generated.name        || "Mapa generado",
                        description: generated.description || "",
                        grid:        generated.grid        || { cols, rows, cellSize: CELL },
                        terrain:     generated.terrain     || buildEmptyTerrain(cols, rows),
                        walls:       generated.walls       ?? [],
                        tokens:      generated.tokens      ?? [],
                        display:     meta.display,
                        aiMeta:      { prompt: meta.prompt, style: meta.style }
                    });
                    setSetupDone(true);
                }}
                onBack={() => navigate("/maps")}
            />
        );
    }

    if (loading) {
        return (
            <div className="container">
                <p style={{ color: "var(--ink-faded)" }}>Cargando mapa…</p>
            </div>
        );
    }

    const { grid, terrain, walls, tokens, props = [] } = mapData;
    const cols    = grid?.cols ?? 20;
    const rows    = grid?.rows ?? 15;
    const stageW  = cols * CELL;
    const stageH  = rows * CELL;

    const ctxToken = ctxMenu
        ? mapData.tokens.find(t => t.id === ctxMenu.tokenId)
        : null;

    return (
        <>
            {/* Full-screen editor overlay — sits above header */}
            <div style={{
                position: "fixed",
                inset: 0,
                zIndex: 300,
                display: "flex",
                flexDirection: "column",
                background: "#1a1208"
            }}>
                {/* ── Top bar ── */}
                <div style={{
                    flexShrink: 0,
                    display: "flex",
                    flexDirection: "column",
                    padding: "0.45rem 0.75rem",
                    gap: "0.4rem",
                    background: "#221a0e",
                    borderBottom: "1px solid #3a2e1a"
                }}>
                    {/* Fila 1: volver + nombre */}
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <button
                            className="btn btn-small"
                            onClick={() => navigate("/maps")}
                            style={{ flexShrink: 0 }}
                        >
                            ← Volver
                        </button>
                        <input
                            value={mapData.name}
                            onChange={e => setMapData(prev => ({ ...prev, name: e.target.value }))}
                            placeholder="Nombre del mapa…"
                            style={{
                                flex: 1,
                                minWidth: 0,
                                background: "#2e2414",
                                color: "#e8d5b7",
                                border: "1px solid #4a3820",
                                borderRadius: "4px",
                                padding: "0.3rem 0.6rem",
                                fontSize: "0.95rem",
                                fontFamily: "var(--font-display)"
                            }}
                        />
                    </div>
                    {/* Fila 2: mensajes + acciones */}
                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                        {sessionFromQuery && !success && !error && (
                            <span style={{ fontSize: "0.72rem", color: "#887755", flex: 1 }}>
                                Vinculado a sesión al guardar
                            </span>
                        )}
                        {error && (
                            <span
                                style={{ color: "var(--blood)", fontSize: "0.75rem", cursor: "pointer", flex: 1 }}
                                onClick={() => setError("")}
                            >{error}</span>
                        )}
                        {success && (
                            <span style={{ color: "var(--gold)", fontSize: "0.75rem", flex: 1 }}>{success}</span>
                        )}
                        {!sessionFromQuery && !success && !error && <span style={{ flex: 1 }} />}
                        {roomPath && (
                            <button className="btn btn-small" onClick={() => navigate(roomPath)} style={{ flexShrink: 0 }}>
                                ← Sala
                            </button>
                        )}
                        {canAI && (
                            <button
                                className="btn btn-small"
                                onClick={() => setShowAI(true)}
                                style={{ background: "#3a1a6e", color: "#cbb0ff", borderColor: "#6030a0", flexShrink: 0 }}
                            >
                                ✨ IA
                            </button>
                        )}
                        <button
                            className="btn btn-small btn-primary"
                            onClick={save}
                            disabled={saving}
                            style={{ flexShrink: 0 }}
                        >
                            {saving ? "Guardando…" : "Guardar"}
                        </button>
                    </div>
                </div>

                {/* ── Body: palette + canvas + tracker ── */}
                <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
                    <Palette
                        activeTab={activeTab}
                        setActiveTab={setActiveTab}
                        selectedTile={selectedTile}
                        paintRot={paintRot}
                        setSelectedTile={setSelectedTile}
                        assetPack={assetPack}
                        tokensPanel={
                            <SavedTokensPanel
                                mode={tokenMode}
                                onMode={setTokenMode}
                                templates={templates}
                                selectedId={selectedTemplate}
                                onSelect={setSelectedTemplate}
                                onDelete={removeTemplate}
                                canDelete={t => user?.role === "admin" || t.createdBy?._id === user?._id}
                                error={templatesError}
                            />
                        }
                        decorPanel={
                            <DecorPanel
                                assetPack={assetPack}
                                selected={decor.selected}
                                onSelect={decor.select}
                                zone={decor.zone}
                                marking={decor.marking}
                                onMarkZone={decor.markZone}
                                onClearZone={decor.clearZone}
                                onScene={decor.scene}
                                onGenerate={decor.generate}
                                onUndo={decor.undo}
                                canUndo={decor.canUndo}
                                onClear={decor.clear}
                            />
                        }
                    />

                    {/* Canvas area */}
                    <div
                        style={{ flex: 1, overflow: "auto", background: "#0e0e0e", position: "relative" }}
                    >
                        <Stage
                            ref={stageRef}
                            width={stageW}
                            height={stageH}
                            onMouseDown={handleStageMouseDown}
                            onMouseMove={handleStageMouseMove}
                            onMouseUp={handleStageMouseUp}
                            onMouseLeave={handleStageMouseLeave}
                            onClick={handleStageClick}
                            onContextMenu={handleStageContextMenu}
                            style={{ cursor: activeTab === "tokens" ? "crosshair" : "cell", display: "block" }}
                        >
                            {/* Terrain */}
                            <Layer listening={false}>
                                {terrain.map((row, r) =>
                                    row.map((tileId, c) => {
                                        const tile = assetPack.tileById[tileId] || TILE_DEFAULT;
                                        const img  = tileImages[tileId] || assetPack.images[tileId];
                                        const rot  = mapData.tileRot?.[`${c},${r}`] ?? 0;
                                        return img ? (
                                            <KonvaImage
                                                key={`${r}-${c}`}
                                                x={c * CELL + CELL / 2}
                                                y={r * CELL + CELL / 2}
                                                offsetX={CELL / 2}
                                                offsetY={CELL / 2}
                                                rotation={rot}
                                                width={CELL}
                                                height={CELL}
                                                image={img}
                                            />
                                        ) : (
                                            <Rect
                                                key={`${r}-${c}`}
                                                x={c * CELL}
                                                y={r * CELL}
                                                width={CELL}
                                                height={CELL}
                                                fill={tile.color}
                                            />
                                        );
                                    })
                                )}

                                {/* Rejilla */}
                                {Array.from({ length: rows + 1 }, (_, r) => (
                                    <Line key={`h${r}`}
                                        points={[0, r * CELL, stageW, r * CELL]}
                                        stroke="#ffffff"
                                        strokeWidth={0.4}
                                        opacity={0.12}
                                    />
                                ))}
                                {Array.from({ length: cols + 1 }, (_, c) => (
                                    <Line key={`v${c}`}
                                        points={[c * CELL, 0, c * CELL, stageH]}
                                        stroke="#ffffff"
                                        strokeWidth={0.4}
                                        opacity={0.12}
                                    />
                                ))}
                            </Layer>

                            {/* Decoración */}
                            <PropsLayer props={props} assetPack={assetPack} showCells={activeTab === "decor"} />

                            {/* Walls */}
                            <Layer listening={false}>
                                {walls.map((w, i) => (
                                    <Line
                                        key={i}
                                        points={[
                                            w.from[0] * CELL, w.from[1] * CELL,
                                            w.to[0]   * CELL, w.to[1]   * CELL
                                        ]}
                                        stroke="#cc2200"
                                        strokeWidth={3}
                                        lineCap="round"
                                    />
                                ))}
                            </Layer>

                            {/* Zona marcada para generar */}
                            {activeTab === "decor" && decor.zone && (
                                <Layer listening={false}>
                                    <Rect x={decor.zone.x * CELL} y={decor.zone.y * CELL}
                                        width={decor.zone.w * CELL} height={decor.zone.h * CELL}
                                        stroke="#ffd700" strokeWidth={2} dash={[8, 4]} fill="rgba(255,215,0,0.08)" />
                                </Layer>
                            )}

                            {/* Tokens — en la pestaña Deco no capturan el ratón */}
                            <Layer listening={activeTab !== "decor"}>
                                {[...tokens].sort((a, b) => a.y - b.y).map(t => (
                                    <TokenShape
                                        key={t.id}
                                        token={t}
                                        tokenImg={t.tokenImg ? tokenImages[t.tokenImg] || assetPack.images[t.tokenImg] : null}
                                        onDragEnd={(e) => handleTokenDragEnd(t.id, e)}
                                        onContextMenu={(e) => handleTokenContextMenu(t.id, e)}
                                    />
                                ))}
                            </Layer>
                        </Stage>
                    </div>
                </div>
            </div>

            {propMenu && props.find(p => p.id === propMenu.propId) && (() => {
                const prop = props.find(p => p.id === propMenu.propId);
                const item = { display: "block", width: "100%", textAlign: "left", background: "none", border: "none", borderRadius: 0, padding: "0.45rem 0.8rem", fontSize: "0.82rem", color: "var(--ink)", cursor: "pointer" };
                const pick = (action) => () => { action(); setPropMenu(null); };
                return (
                    <div role="menu" onPointerDown={e => e.stopPropagation()}
                        style={{ position: "fixed", left: propMenu.x, top: propMenu.y, zIndex: 400, background: "var(--parchment)", border: "1px solid var(--parchment-shadow)", borderRadius: 6, boxShadow: "0 4px 16px rgba(0,0,0,0.6)", minWidth: 180 }}>
                        <button style={item} onClick={pick(() => decor.rotate(prop.id, 1))}>Girar ↻ (R)</button>
                        <button style={item} onClick={pick(() => decor.rotate(prop.id, -1))}>Girar ↺ (Mayús+R)</button>
                        <button style={item} onClick={pick(() => decor.update(prop.id, { flip: !prop.flip }))}>Voltear</button>
                        <button style={item} onClick={pick(() => decor.update(prop.id, { blocks: !prop.blocks }))}>
                            {prop.blocks ? "Dejar pasar" : "Bloquear el paso"}
                        </button>
                        <button style={{ ...item, color: "var(--blood)" }} onClick={pick(() => decor.remove(prop.id))}>Eliminar</button>
                    </div>
                );
            })()}

            {/* Context menu — z-index mayor que el editor (300) para no quedar tapado */}
            {ctxMenu && ctxToken && (
                <TokenMenuFrame x={ctxMenu.x} y={ctxMenu.y}>
                    {(wide) => <TokenContextMenu
                        wide={wide}
                        packTokens={assetPack.tokens}
                        token={ctxToken}
                        onUpdate={updateToken}
                        onDelete={() => deleteToken(ctxMenu.tokenId)}
                        onSaveTemplate={saveTemplate}
                        onClose={() => setCtxMenu(null)}
                        onViewLinked={(type, id) => {
                            setCtxMenu(null);
                            setLinkedDetail({ type, id });
                        }}
                    />}
                </TokenMenuFrame>
            )}

            {showAI && (
                <AIModal
                    initialPrompt={mapData.aiMeta?.prompt ?? ""}
                    initialStyle={mapData.aiMeta?.style   ?? "dungeon"}
                    onClose={() => setShowAI(false)}
                    onResult={loadAIResult}
                />
            )}

            {linkedDetail && (
                <LinkedDetailModal
                    type={linkedDetail.type}
                    id={linkedDetail.id}
                    onClose={() => setLinkedDetail(null)}
                />
            )}
        </>
    );
}

// ─── Palette ──────────────────────────────────────────────────────────────────

function Palette({ activeTab, setActiveTab, selectedTile, setSelectedTile, paintRot, decorPanel, tokensPanel, assetPack }) {
    const imported = (category) => assetPack.tiles.filter(t => t.category === category);
    // Los de serie con dibujo nuevo lo estrenan; los sustituidos desaparecen
    const builtIn = (list) => list
        .filter(t => !assetPack.replaced.has(t.id))
        .map(t => assetPack.skins[t.id] ? { ...t, img: assetPack.skins[t.id] } : t);
    const tiles =
        activeTab === "terrain"   ? [...builtIn(TERRAIN_TILES), ...imported("terrain")] :
        activeTab === "furniture" ? [...builtIn(WALL_TILES), ...imported("wall"), ...builtIn(FURNITURE_TILES)] :
        [];

    return (
        <div style={{
            width: 168,
            flexShrink: 0,
            background: "#1e1610",
            borderRight: "1px solid #3a2e1a",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden"
        }}>
            {/* Tabs */}
            <div style={{ display: "flex", borderBottom: "1px solid #3a2e1a" }}>
                {[["terrain", "Suelo"], ["furniture", "Muros"], ["decor", "Deco"], ["tokens", "Tokens"]].map(([tab, label]) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        style={{
                            flex: 1,
                            padding: "0.4rem 0",
                            fontSize: "0.6rem",
                            letterSpacing: 0,
                            background: activeTab === tab ? "var(--gold)" : "transparent",
                            color: activeTab === tab ? "#1a1008" : "#887755",
                            border: "none",
                            cursor: "pointer",
                            fontFamily: "var(--font-body)",
                            borderRadius: 0,
                            textTransform: "uppercase"
                        }}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Tile grid */}
            <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
                {activeTab === "decor" ? decorPanel : activeTab !== "tokens" ? (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                        {tiles.map(tile => (
                            <TileThumbnail
                                key={tile.id}
                                tile={tile}
                                isSelected={selectedTile === tile.id}
                                onClick={() => setSelectedTile(tile.id)}
                            />
                        ))}
                    </div>
                ) : tokensPanel}
            </div>

            {/* Hint */}
            {activeTab === "decor" && (
                <div style={{ padding: "6px 8px", fontSize: "0.62rem", color: "#665544", borderTop: "1px solid #3a2e1a", lineHeight: 1.4 }}>
                    Clic: colocar · Arrastrar: mover<br />Shift+clic: borrar · Clic derecho: opciones<br />Casilla roja: bloquea el paso
                </div>
            )}
            {(activeTab === "terrain" || activeTab === "furniture") && (
                <div style={{
                    padding: "6px 8px",
                    fontSize: "0.62rem",
                    color: "#665544",
                    borderTop: "1px solid #3a2e1a",
                    lineHeight: 1.4
                }}>
                    Click: pintar<br />Shift+click: borrar<br />R: girar la casilla (Mayús+R al revés)
                    {paintRot ? <><br /><span style={{ color: "#b8860b" }}>Pintando girado {paintRot}°</span></> : null}
                </div>
            )}
        </div>
    );
}

function TileThumbnail({ tile, isSelected, onClick }) {
    return (
        <div
            onClick={onClick}
            title={tile.name}
            style={{
                width: 44,
                height: 44,
                cursor: "pointer",
                border: `2px solid ${isSelected ? "var(--gold)" : "#3a2e1a"}`,
                borderRadius: 4,
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "#0e0e0e",
                flexShrink: 0
            }}
        >
            {tile.img
                ? <img src={tile.img} width={32} height={32} style={{ imageRendering: "pixelated", display: "block" }} alt={tile.name} />
                : <div dangerouslySetInnerHTML={{ __html: tile.svg }} style={{ lineHeight: 0 }} />
            }
        </div>
    );
}

// ─── Token shape (Konva) ──────────────────────────────────────────────────────

function TokenShape({ token, tokenImg, onDragEnd, onContextMenu }) {
    return (
        <Group
            x={token.x * CELL}
            y={token.y * CELL}
            draggable
            onDragEnd={onDragEnd}
            onContextMenu={onContextMenu}
            onClick={e => { e.cancelBubble = true; }}
        >
            <TokenFigure token={token} tokenImg={tokenImg} size={CELL} />
            {token.hp?.current !== undefined && (
                <Text x={-4} y={-4} text={String(token.hp.current)} fontSize={10} fontStyle="bold"
                    fill="#ffffff" shadowColor="black" shadowBlur={2} shadowOpacity={1} />
            )}
            <Text
                x={-CELL / 2}
                y={CELL + 2}
                width={CELL * 2}
                text={token.name}
                fontSize={9}
                fill="#ffffff"
                align="center"
                shadowColor="black"
                shadowBlur={3}
                shadowOpacity={0.8}
            />
        </Group>
    );
}

// ─── Token context menu ───────────────────────────────────────────────────────

// Ventana de "Editar token": junto al clic en PC y tablet, panel inferior a todo el ancho en móvil
const MENU_WIDE_MIN = 640;
function TokenMenuFrame({ x, y, children }) {
    const ref = useRef(null);
    const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });
    const [height, setHeight] = useState(0);
    useEffect(() => {
        const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);
    useLayoutEffect(() => {
        if (!ref.current) return;
        const observer = new ResizeObserver(() => setHeight(ref.current?.offsetHeight ?? 0));
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, []);

    const wide = viewport.w >= MENU_WIDE_MIN;
    const width = Math.min(480, viewport.w - 16);
    const place = wide
        ? {
            left: Math.max(8, Math.min(x, viewport.w - width - 8)),
            top:  Math.max(8, Math.min(y, viewport.h - height - 8)),
            width, maxHeight: viewport.h - 16, borderRadius: 6
        }
        : { left: 0, right: 0, bottom: 0, maxHeight: "85vh", borderRadius: "12px 12px 0 0" };

    return (
        <div ref={ref} role="dialog" aria-label="Editar token"
            onPointerDown={e => e.stopPropagation()}
            style={{
                position: "fixed", zIndex: 400, ...place,
                display: "flex", flexDirection: "column", boxSizing: "border-box",
                background: "var(--parchment)", border: "1px solid var(--parchment-shadow)",
                boxShadow: "0 4px 16px rgba(0,0,0,0.6)"
            }}>
            {children(wide)}
        </div>
    );
}

function TokenContextMenu({ wide = true, token, onUpdate, onDelete, onSaveTemplate, onClose, onViewLinked, packTokens = [] }) {
    const [name,    setName]    = useState(token.name  ?? "");
    const [kind,    setKind]    = useState(token.kind  ?? "npc");
    const [color,   setColor]   = useState(token.color ?? "#6b4226");
    const [hp,      setHp]      = useState(token.hp?.current ?? "");
    // linked ref IDs (may be populated objects from server, extract _id)
    const [linkedMonsterId, setLinkedMonsterId] = useState(
        token.monster?._id ?? token.monster ?? ""
    );
    const [linkedObjectId, setLinkedObjectId] = useState(
        token.object?._id ?? token.object ?? ""
    );
    // display names survive before save+reload
    const [linkedMonsterName, setLinkedMonsterName] = useState(token.monster?.name ?? "");
    const [linkedObjectName,  setLinkedObjectName]  = useState(token.object?.name  ?? "");
    const [tokenImg, setTokenImg] = useState(token.tokenImg ?? "");

    const [searchQ,    setSearchQ]    = useState("");
    const [searchRes,  setSearchRes]  = useState([]);
    const [searching,  setSearching]  = useState(false);
    const [allObjects, setAllObjects] = useState(null); // loaded once per menu open
    const searchTimer = useRef(null);

    const canLink = kind === "monster" || kind === "object";
    const currentLinkedId   = kind === "monster" ? linkedMonsterId : linkedObjectId;
    const currentLinkedName = kind === "monster" ? linkedMonsterName : linkedObjectName;

    // Load object catalog once when kind switches to "object"
    useEffect(() => {
        if (kind !== "object" || allObjects !== null) return;
        objectsApi.list()
            .then(data => setAllObjects(data))
            .catch(() => setAllObjects([]));
    }, [kind, allObjects]);

    // Clear results when kind changes
    useEffect(() => { setSearchQ(""); setSearchRes([]); }, [kind]);

    // Monster search: server-side with debounce
    useEffect(() => {
        if (kind !== "monster" || searchQ.trim().length < 2) { setSearchRes([]); return; }
        clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(async () => {
            setSearching(true);
            try {
                const data = await monstersApi.list({ search: searchQ.trim() });
                setSearchRes((data.monsters ?? data).slice(0, 6));
            } catch { setSearchRes([]); }
            finally { setSearching(false); }
        }, 300);
        return () => clearTimeout(searchTimer.current);
    }, [searchQ, kind]);

    // Object search: filter in memory (no API call on every keystroke)
    useEffect(() => {
        if (kind !== "object" || !allObjects) return;
        const q = searchQ.trim().toLowerCase();
        if (q.length < 2) { setSearchRes([]); return; }
        setSearchRes(allObjects.filter(o => o.name.toLowerCase().includes(q)).slice(0, 6));
    }, [searchQ, kind, allObjects]);

    const handleLink = (item) => {
        if (kind === "monster") {
            setLinkedMonsterId(item._id);
            setLinkedMonsterName(item.name);
        } else {
            setLinkedObjectId(item._id);
            setLinkedObjectName(item.name);
        }
        setSearchQ("");
        setSearchRes([]);
    };

    const buildUpdated = () => {
        const updated = { ...token, name, kind, color, tokenImg: tokenImg || undefined };
        if (hp !== "" && hp !== undefined) {
            updated.hp = { current: Number(hp), max: token.hp?.max ?? Number(hp) };
        }
        if (kind === "monster") {
            updated.monster = linkedMonsterId || undefined;
            updated.object  = undefined;
        } else if (kind === "object") {
            updated.object  = linkedObjectId || undefined;
            updated.monster = undefined;
        } else {
            updated.monster = undefined;
            updated.object  = undefined;
        }
        // conserva el nombre del vínculo para mostrarlo en Creados sin recargar
        if (updated.monster && linkedMonsterName) updated.monster = { _id: linkedMonsterId, name: linkedMonsterName };
        if (updated.object && linkedObjectName) updated.object = { _id: linkedObjectId, name: linkedObjectName };
        return updated;
    };
    const handleSave = () => onUpdate(buildUpdated());
    const handleSaveTemplate = () => {
        const updated = buildUpdated();
        onUpdate(updated);
        onSaveTemplate(updated);
    };

    const lbl = { fontSize: "0.72rem", display: "block", marginBottom: "0.2rem", color: "var(--ink-faded)" };
    const inp = { width: "100%", fontSize: "0.8rem", boxSizing: "border-box" };

    return (
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
            {/* Cabecera: título + botón cerrar */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.65rem 0.85rem 0.4rem" }}>
                <span style={{ fontSize: "0.72rem", fontFamily: "Cinzel, serif", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--ink-faded)" }}>
                    Editar token
                </span>
                <button
                    onClick={onClose}
                    style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1rem", color: "var(--ink-faded)", lineHeight: 1, padding: "0 2px" }}
                    title="Cerrar"
                >
                    ✕
                </button>
            </div>

            {/* Cuerpo: datos a la izquierda e imagen a la derecha (en móvil, una columna) */}
            <div style={{
                flex: 1, minHeight: 0, overflowY: "auto", padding: "0 0.85rem",
                display: "grid", gap: "0 1rem", alignItems: "start",
                gridTemplateColumns: wide ? "minmax(0, 1fr) minmax(0, 1fr)" : "minmax(0, 1fr)"
            }}>
            <div>
            {/* Name */}
            <div style={{ marginBottom: "0.45rem" }}>
                <label style={lbl}>Nombre</label>
                <input value={name} onChange={e => setName(e.target.value)} style={inp} autoFocus />
            </div>

            {/* Kind */}
            <div style={{ marginBottom: "0.45rem" }}>
                <label style={lbl}>Tipo</label>
                <select value={kind} onChange={e => setKind(e.target.value)} style={inp}>
                    <option value="monster">Monstruo</option>
                    <option value="npc">NPC</option>
                    <option value="object">Objeto</option>
                    <option value="pc">Personaje</option>
                </select>
            </div>

            {/* HP + Color */}
            <div style={{ display: "flex", gap: "0.4rem", marginBottom: "0.45rem" }}>
                <div style={{ flex: 1 }}>
                    <label style={lbl}>HP actual</label>
                    <input type="number" value={hp} onChange={e => setHp(e.target.value)}
                        style={inp} placeholder="—" />
                </div>
                <div>
                    <label style={lbl}>Color</label>
                    <input type="color" value={color} onChange={e => setColor(e.target.value)}
                        style={{ width: 40, height: 32, border: "none", padding: 2, cursor: "pointer" }} />
                </div>
            </div>

            {/* Link to bestiario / catalog */}
            {canLink && (
                <div style={{ borderTop: "1px solid var(--parchment-shadow)", paddingTop: "0.45rem", marginBottom: "0.45rem" }}>
                    <label style={lbl}>
                        {kind === "monster" ? "Vincular a Bestiario" : "Vincular a Catálogo"}
                    </label>

                    {/* Already linked */}
                    {currentLinkedId && (
                        <div style={{ display: "flex", gap: "0.3rem", alignItems: "center", marginBottom: "0.3rem" }}>
                            <span style={{ fontSize: "0.75rem", flex: 1, color: "var(--gold)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {currentLinkedName || "Vinculado"}
                            </span>
                            <button
                                className="btn btn-small btn-primary"
                                style={{ flexShrink: 0, fontSize: "0.68rem" }}
                                onClick={() => onViewLinked(kind, currentLinkedId)}
                            >
                                Ver ficha
                            </button>
                            <button
                                className="btn btn-small"
                                style={{ flexShrink: 0, fontSize: "0.68rem", color: "var(--ink-faded)" }}
                                onClick={() => {
                                    if (kind === "monster") { setLinkedMonsterId(""); setLinkedMonsterName(""); }
                                    else { setLinkedObjectId(""); setLinkedObjectName(""); }
                                }}
                            >
                                ✕
                            </button>
                        </div>
                    )}

                    {/* Search */}
                    <input
                        value={searchQ}
                        onChange={e => setSearchQ(e.target.value)}
                        style={{ ...inp, marginBottom: "0.2rem" }}
                        placeholder={kind === "monster" ? "Buscar monstruo…" : "Buscar objeto…"}
                    />
                    {searching && (
                        <p style={{ fontSize: "0.7rem", color: "var(--ink-faded)", margin: "0.2rem 0" }}>Buscando…</p>
                    )}
                    {kind === "object" && allObjects === null && (
                        <p style={{ fontSize: "0.7rem", color: "var(--ink-faded)", margin: "0.2rem 0" }}>Cargando catálogo…</p>
                    )}
                    {searchRes.length > 0 && (
                        <ul style={{ listStyle: "none", padding: 0, margin: 0, border: "1px solid var(--parchment-shadow)", borderRadius: 3, maxHeight: 120, overflowY: "auto" }}>
                            {searchRes.map(item => (
                                <li
                                    key={item._id}
                                    onClick={() => handleLink(item)}
                                    style={{ padding: "0.3rem 0.5rem", fontSize: "0.78rem", cursor: "pointer", borderBottom: "1px solid var(--parchment-shadow)" }}
                                    onMouseEnter={e => e.currentTarget.style.background = "rgba(0,0,0,0.05)"}
                                    onMouseLeave={e => e.currentTarget.style.background = ""}
                                >
                                    <strong>{item.name}</strong>
                                    {kind === "monster" && item.challengeRating !== undefined && (
                                        <span style={{ color: "var(--ink-faded)", marginLeft: "0.3rem" }}>CR {item.challengeRating}</span>
                                    )}
                                    {kind === "object" && item.category && (
                                        <span style={{ color: "var(--ink-faded)", marginLeft: "0.3rem" }}>{item.category}</span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            </div>

            {/* Token image picker */}
            <div style={wide ? { marginBottom: "0.45rem" } : { borderTop: "1px solid var(--parchment-shadow)", paddingTop: "0.45rem", marginBottom: "0.45rem" }}>
                <label style={lbl}>Imagen del token</label>
                <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", alignItems: "center", maxHeight: wide ? 300 : 148, overflowY: "auto" }}>
                    {/* Sin imagen */}
                    <div
                        title="Sin imagen"
                        onClick={() => setTokenImg("")}
                        style={{
                            width: 32, height: 32, flexShrink: 0,
                            border: `2px solid ${!tokenImg ? "var(--gold)" : "var(--parchment-shadow)"}`,
                            borderRadius: 4, cursor: "pointer",
                            background: color,
                            display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: 14, color: "#fff", fontWeight: 700
                        }}
                    >×</div>
                    {[...TOKEN_IMAGES, ...packTokens].map(ti => (
                        <img
                            key={ti.id}
                            src={ti.img}
                            title={ti.name}
                            width={32}
                            height={32}
                            onClick={() => setTokenImg(ti.img)}
                            style={{
                                cursor: "pointer", flexShrink: 0,
                                border: `2px solid ${tokenImg === ti.img ? "var(--gold)" : "var(--parchment-shadow)"}`,
                                borderRadius: 4,
                                imageRendering: "pixelated"
                            }}
                        />
                    ))}
                </div>
            </div>

            </div>

            {/* Acciones: fuera del desplazamiento, siempre a la vista */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", padding: "0.55rem 0.85rem 0.75rem", borderTop: "1px solid var(--parchment-shadow)" }}>
                <button className="btn btn-small btn-primary" style={{ flex: "1 1 auto", minWidth: 0 }} onClick={handleSave}>
                    Guardar
                </button>
                {kind !== "pc" && (
                    <button className="btn btn-small" style={{ flex: "1 1 auto", minWidth: 0 }} onClick={handleSaveTemplate}
                        title="Lo guarda para colocarlo en cualquier mapa desde Tokens → Creados">
                        ★ Guardar en Creados
                    </button>
                )}
                <button className="btn btn-small" style={{ color: "var(--blood)", flex: "1 1 auto", minWidth: 0 }} onClick={onDelete}>
                    Eliminar
                </button>
            </div>
        </div>
    );
}

// ─── AI generation modal ──────────────────────────────────────────────────────

function AIModal({ initialPrompt = "", initialStyle = "dungeon", onClose, onResult }) {
    const [prompt,     setPrompt]     = useState(initialPrompt);
    const [size,       setSize]       = useState(null);
    const [style,      setStyle]      = useState(initialStyle);
    const [generating, setGenerating] = useState(false);
    const [error,      setError]      = useState("");

    const generate = async () => {
        if (!prompt.trim()) { setError("Describe el mapa que quieres generar"); return; }
        setGenerating(true);
        setError("");
        try {
            const result = await mapsApi.generate(prompt.trim(), { cols: size.cols, rows: size.rows, style });
            onResult(result, { prompt: prompt.trim(), style, display: size.display });
        } catch (err) {
            setError(err.message);
            setGenerating(false);
        }
    };

    return (
        <div
            className="modal-overlay"
            style={{ zIndex: 400 }}
            onClick={onClose}
        >
            <div
                className="scroll-card"
                style={{ maxWidth: 520, width: "90%", padding: "2rem" }}
                onClick={e => e.stopPropagation()}
            >
                <h2 style={{ marginTop: 0, fontFamily: "var(--font-display)" }}>
                    Generar mapa con IA
                </h2>
                <p style={{ color: "var(--ink-faded)", fontSize: "0.85rem", margin: "0 0 1.25rem" }}>
                    Describe el lugar en lenguaje natural. La IA generará el terreno, los muros y colocará
                    monstruos del bestiario si encajan con el ambiente.
                </p>

                <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>
                    Descripción del lugar
                </label>
                <textarea
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    rows={4}
                    placeholder="Una taberna de piedra a media luz, con mesas de madera y una barra al fondo…"
                    style={{ width: "100%", resize: "vertical", marginBottom: "1rem", boxSizing: "border-box" }}
                    autoFocus
                />

                <div style={{ marginBottom: "1rem" }}>
                    <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Estilo</label>
                    <select value={style} onChange={e => setStyle(e.target.value)} style={{ width: "100%" }}>
                        {STYLE_OPTIONS.map(([val, label]) => (
                            <option key={val} value={val}>{label}</option>
                        ))}
                    </select>
                </div>
                <div style={{ marginBottom: "1rem" }}>
                    <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Tamaño</label>
                    <MapSizePicker onChange={setSize} />
                </div>

                {error && (
                    <div className="alert" style={{ marginBottom: "1rem" }} onClick={() => setError("")}>
                        {error}
                    </div>
                )}

                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    <button
                        className="btn btn-primary"
                        onClick={generate}
                        disabled={generating || !prompt.trim() || !size}
                    >
                        {generating ? "Generando…" : "Generar mapa"}
                    </button>
                    <button className="btn" onClick={onClose} disabled={generating}>
                        Cancelar
                    </button>
                    {generating && (
                        <span style={{ color: "var(--ink-faded)", fontSize: "0.8rem" }}>
                            Esto puede tardar 15–30 s…
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── New map setup screen ─────────────────────────────────────────────────────

const STYLE_OPTIONS = [
    ["dungeon", "Mazmorra"],
    ["bosque",  "Bosque / Exterior"],
    ["taberna", "Taberna"],
    ["ciudad",  "Edificio urbano"],
    ["templo",  "Templo / Catedral"]
];

function MapSetup({ canAI, sessionFromQuery, onStart, onStartFromAI, onBack }) {
    const [mode, setMode] = useState("manual");

    // Manual state
    const [name, setName] = useState("");
    const [size, setSize] = useState(null);

    // AI state
    const [aiPrompt,    setAiPrompt]    = useState("");
    const [aiSize,      setAiSize]      = useState(null);
    const [aiStyle,     setAiStyle]     = useState("dungeon");
    const [generating,  setGenerating]  = useState(false);
    const [error,       setError]       = useState("");

    const handleManual = (e) => {
        e.preventDefault();
        if (!name.trim()) { setError("El nombre del mapa es obligatorio"); return; }
        if (!size) return;
        onStart(name.trim(), size);
    };

    const handleAI = async () => {
        if (!aiPrompt.trim()) { setError("Describe el mapa que quieres generar"); return; }
        if (!aiSize) return;
        setGenerating(true);
        setError("");
        try {
            const result = await mapsApi.generate(aiPrompt.trim(), { cols: aiSize.cols, rows: aiSize.rows, style: aiStyle });
            onStartFromAI(result, { prompt: aiPrompt.trim(), style: aiStyle, display: aiSize.display });
        } catch (err) {
            setError(err.message);
            setGenerating(false);
        }
    };

    const modeBtn = (id, label) => (
        <button
            key={id}
            type="button"
            onClick={() => { setMode(id); setError(""); }}
            style={{
                flex: 1, padding: "0.6rem",
                border: `2px solid ${mode === id ? "var(--gold)" : "var(--parchment-shadow)"}`,
                borderRadius: 6, cursor: "pointer", fontWeight: mode === id ? 700 : 400,
                background: mode === id ? "rgba(218,165,32,0.1)" : "transparent",
                color: mode === id ? "var(--gold)" : "var(--ink-faded)",
                fontSize: "0.9rem"
            }}
        >{label}</button>
    );

    return (
        <div className="container map-setup">
            <div className="scroll-card map-setup__card">
                <h2 style={{ marginTop: 0, fontFamily: "var(--font-display)" }}>Nuevo mapa táctico</h2>
                {sessionFromQuery && (
                    <p style={{ color: "var(--gold)", fontSize: "0.85rem", margin: "0 0 1rem" }}>
                        Se vinculará a la sesión al guardar.
                    </p>
                )}

                {/* Mode selector: sin permiso de IA solo queda el manual */}
                {canAI && (
                    <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem" }}>
                        {modeBtn("manual", "✏️  Manual")}
                        {modeBtn("ai",     "✨  Generar con IA")}
                    </div>
                )}

                {mode === "manual" ? (
                    <form onSubmit={handleManual}>
                        <div style={{ marginBottom: "1rem" }}>
                            <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>
                                Nombre del mapa *
                            </label>
                            <input
                                value={name}
                                onChange={e => { setName(e.target.value); if (error) setError(""); }}
                                placeholder="La Taberna del Ciervo Negro…"
                                style={{
                                    width: "100%", boxSizing: "border-box",
                                    borderColor: error ? "var(--blood)" : undefined
                                }}
                                autoFocus
                            />
                            {error && (
                                <p style={{ margin: "0.35rem 0 0", fontSize: "0.8rem", color: "var(--blood)" }}>
                                    {error}
                                </p>
                            )}
                        </div>
                        <div style={{ marginBottom: "1.5rem" }}>
                            <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Tamaño</label>
                            <MapSizePicker onChange={setSize} />
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                            <button type="submit" className="btn btn-primary">
                                Abrir editor
                            </button>
                            <button type="button" className="btn" onClick={onBack}>Cancelar</button>
                        </div>
                    </form>
                ) : (
                    <div>
                        <div style={{ marginBottom: "1rem" }}>
                            <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>
                                Descripción del lugar *
                            </label>
                            <textarea
                                value={aiPrompt}
                                onChange={e => setAiPrompt(e.target.value)}
                                rows={5}
                                placeholder="Una sala de tortura abandonada bajo un castillo. Entrada por un pasillo estrecho con cadenas en las paredes, celda lateral con barrotes rotos y una cámara principal con mesa de tortura y altar profano…"
                                style={{ width: "100%", resize: "vertical", boxSizing: "border-box", marginBottom: 0 }}
                                autoFocus
                            />
                        </div>
                        <div style={{ marginBottom: "1rem" }}>
                            <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Estilo</label>
                            <select value={aiStyle} onChange={e => setAiStyle(e.target.value)} style={{ width: "100%" }}>
                                {STYLE_OPTIONS.map(([val, label]) => (
                                    <option key={val} value={val}>{label}</option>
                                ))}
                            </select>
                        </div>
                        <div style={{ marginBottom: "1rem" }}>
                            <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Tamaño</label>
                            <MapSizePicker onChange={setAiSize} />
                        </div>
                        {error && (
                            <div className="alert" style={{ marginBottom: "1rem" }} onClick={() => setError("")}>{error}</div>
                        )}
                        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                            <button
                                className="btn btn-primary"
                                onClick={handleAI}
                                disabled={generating || !aiPrompt.trim() || !aiSize}
                            >
                                {generating ? "Generando…" : "Generar mapa"}
                            </button>
                            <button className="btn" onClick={onBack} disabled={generating}>Cancelar</button>
                            {generating && (
                                <span style={{ color: "var(--ink-faded)", fontSize: "0.8rem" }}>
                                    Esto puede tardar 20–40 s…
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Linked detail modal (monster or object) ──────────────────────────────────

function LinkedDetailModal({ type, id, onClose }) {
    const [data,    setData]    = useState(null);
    const [loading, setLoading] = useState(true);
    const [error,   setError]   = useState("");

    useEffect(() => {
        setLoading(true);
        const fetch = type === "monster" ? monstersApi.get(id) : objectsApi.get(id);
        fetch
            .then(d => { setData(d); setLoading(false); })
            .catch(err => { setError(err.message); setLoading(false); });
    }, [id, type]);

    return (
        <div className="modal-overlay" style={{ zIndex: 400 }} onClick={onClose}>
            <div
                className="scroll-card"
                style={{ maxWidth: 540, width: "90%", padding: "1.75rem", maxHeight: "85vh", overflowY: "auto" }}
                onClick={e => e.stopPropagation()}
            >
                {loading && <p style={{ color: "var(--ink-faded)" }}>Cargando…</p>}
                {error   && <p style={{ color: "var(--blood)" }}>{error}</p>}
                {data && type === "monster" && <MonsterDetail monster={data} />}
                {data && type === "object"  && <ObjectDetail  obj={data}     />}
                <button className="btn btn-small" style={{ marginTop: "1.25rem" }} onClick={onClose}>
                    Cerrar
                </button>
            </div>
        </div>
    );
}

function MonsterDetail({ monster: m }) {
    const stat = (v) => {
        const mod = Math.floor((v - 10) / 2);
        return `${v} (${mod >= 0 ? "+" : ""}${mod})`;
    };
    return (
        <>
            <h2 style={{ marginTop: 0, fontFamily: "var(--font-display)" }}>{m.name}</h2>
            <p style={{ color: "var(--ink-faded)", fontSize: "0.85rem", margin: "0 0 0.75rem" }}>
                {[m.size, m.type, m.alignment].filter(Boolean).join(" · ")}
                {m.challengeRating !== undefined && (
                    <span style={{ marginLeft: "0.5rem", color: "var(--gold)" }}>CR {m.challengeRating}</span>
                )}
            </p>
            {/* Core stats */}
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
                {m.armorClass  != null && (
                    <StatChip label="CA"  value={`${m.armorClass}${m.armorClassNote ? ` (${m.armorClassNote})` : ""}`} />
                )}
                {m.hitPoints != null && (
                    <StatChip label="PG"  value={
                        typeof m.hitPoints === "object"
                            ? `${m.hitPoints.average}${m.hitPoints.roll ? ` (${m.hitPoints.roll})` : ""}`
                            : m.hitPoints
                    } />
                )}
                {m.speed?.length > 0 && (
                    <StatChip label="Vel" value={Array.isArray(m.speed) ? m.speed.join(", ") : m.speed} />
                )}
            </div>
            {/* Ability scores */}
            {m.stats && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: "0.3rem", marginBottom: "0.75rem", textAlign: "center" }}>
                    {[["FUE",m.stats.strength],["DES",m.stats.dexterity],["CON",m.stats.constitution],["INT",m.stats.intelligence],["SAB",m.stats.wisdom],["CAR",m.stats.charisma]].map(([lbl, val]) => (
                        <div key={lbl} style={{ background: "rgba(0,0,0,0.06)", borderRadius: 4, padding: "0.3rem 0" }}>
                            <div style={{ fontSize: "0.65rem", color: "var(--ink-faded)", fontWeight: 600 }}>{lbl}</div>
                            <div style={{ fontSize: "0.85rem", fontWeight: 700 }}>{stat(val ?? 10)}</div>
                        </div>
                    ))}
                </div>
            )}
            {m.description && (
                <p style={{ fontSize: "0.85rem", color: "var(--ink-faded)", marginBottom: "0.75rem" }}>{m.description}</p>
            )}
            {/* Actions */}
            {m.actions?.length > 0 && (
                <>
                    <h4 style={{ marginBottom: "0.4rem" }}>Acciones</h4>
                    {m.actions.map((a, i) => (
                        <div key={i} style={{ marginBottom: "0.5rem" }}>
                            <strong style={{ fontSize: "0.85rem" }}>{a.name}.</strong>{" "}
                            <span style={{ fontSize: "0.83rem", color: "var(--ink-faded)" }}>{a.description}</span>
                        </div>
                    ))}
                </>
            )}
        </>
    );
}

function ObjectDetail({ obj }) {
    const RARITY = { common: "Común", uncommon: "Poco común", rare: "Rara", "very rare": "Muy rara", legendary: "Legendaria", artifact: "Artefacto" };
    const CAT    = { weapon: "Arma", armor: "Armadura", shield: "Escudo", potion: "Poción", scroll: "Pergamino", wondrous: "Objeto maravilloso", tool: "Herramienta", gear: "Equipo", ammunition: "Munición" };
    return (
        <>
            <h2 style={{ marginTop: 0, fontFamily: "var(--font-display)" }}>{obj.name}</h2>
            <p style={{ color: "var(--ink-faded)", fontSize: "0.85rem", margin: "0 0 0.75rem" }}>
                {CAT[obj.category] ?? obj.category}
                {obj.stats?.rarity && (
                    <span style={{ marginLeft: "0.5rem", color: "var(--gold)" }}>
                        {RARITY[obj.stats.rarity] ?? obj.stats.rarity}
                    </span>
                )}
                {obj.stats?.requiresAttunement && (
                    <span style={{ marginLeft: "0.5rem", color: "var(--blood)" }}>requiere sintonización</span>
                )}
            </p>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
                {obj.stats?.damage     && <StatChip label="Daño"  value={`${obj.stats.damage}${obj.stats.damageType ? " "+obj.stats.damageType : ""}`} />}
                {obj.stats?.armorClass && <StatChip label="CA"    value={obj.stats.armorClass} />}
                {obj.stats?.attackBonus > 0 && <StatChip label="Ataque" value={`+${obj.stats.attackBonus}`} />}
                {obj.cost > 0          && <StatChip label="Coste" value={`${obj.cost} po`} />}
            </div>
            {obj.stats?.properties?.length > 0 && (
                <p style={{ fontSize: "0.82rem", color: "var(--ink-faded)", marginBottom: "0.75rem" }}>
                    <strong>Propiedades:</strong> {obj.stats.properties.join(", ")}
                </p>
            )}
            {obj.description && (
                <p style={{ fontSize: "0.85rem", color: "var(--ink-faded)" }}>{obj.description}</p>
            )}
        </>
    );
}

function StatChip({ label, value }) {
    return (
        <div style={{ background: "rgba(0,0,0,0.07)", borderRadius: 4, padding: "0.2rem 0.5rem", fontSize: "0.8rem" }}>
            <span style={{ color: "var(--ink-faded)", marginRight: "0.25rem" }}>{label}</span>
            <strong>{value}</strong>
        </div>
    );
}
