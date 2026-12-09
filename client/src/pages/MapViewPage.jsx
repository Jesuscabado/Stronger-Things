import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Stage, Layer, Rect, Line, Group, Circle, Text, Image as KonvaImage } from "react-konva";
import { useSessionSocket } from "../hooks/useMapSocket.js";
import PropsLayer from "../components/maps/PropsLayer.jsx";
import { useAssetPack } from "../hooks/useAssetPack.js";
import { obstacleCells } from "../../../server/src/shared/mapProps.js";
import TokenFigure from "../components/maps/TokenFigure.jsx";
import { conditionById } from "../utils/conditions.js";
import InitiativeTracker from '../components/combat/InitiativeTracker.jsx';
import { TILE_CATALOG, TILE_DEFAULT, TOKEN_IMAGES } from "../utils/tileCatalog.js";
import { parseSpeedFeet } from "../utils/speed.js";
import { mapsApi } from "../api/maps.js";
import { isSameScreen, realSizeScale } from "../utils/mapDisplay.js";

const CELL = 32;

const ABILITY_LABELS = { strength:"FUE", dexterity:"DES", constitution:"CON", intelligence:"INT", wisdom:"SAB", charisma:"CAR" };
const mod = (v) => { const m = Math.floor(((v||10)-10)/2); return (m>=0?"+":"")+m; };

// Extrae la velocidad en pies de un personaje o monstruo y la convierte a celdas
function speedCells(token) {
    if (token.character && typeof token.character === "object")
        return Math.round((token.character.combatStats?.speed ?? 30) / 5);
    if (token.monster && typeof token.monster === "object")
        return Math.round(parseSpeedFeet(token.monster.speed) / 5);
    return 6;
}

/**
 * Celdas dentro de distancia Manhattan maxCells desde (sx,sy).
 * No tiene en cuenta muros. Se usa como "área teórica".
 */
function buildRange(sx, sy, maxCells, cols, rows) {
    const set = new Set();
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (Math.abs(c - sx) + Math.abs(r - sy) <= maxCells)
                set.add(`${c},${r}`);
        }
    }
    return set;
}

/**
 * BFS desde (sx, sy) hasta maxCells pasos.
 * walls: Array<{from:[c,r], to:[c,r]}>
 * Devuelve Set<"c,r"> de celdas alcanzables (incluye la de origen).
 */
function buildReachable(sx, sy, maxCells, walls, cols, rows, obstacles) {
    // Construye un Set de segmentos de muro para lookup O(1)
    // Clave normalizada: "c1,r1-c2,r2" con c1<c2 o (c1==c2 y r1<r2)
    const wallSet = new Set();
    for (const w of walls) {
        const [c1, r1] = w.from;
        const [c2, r2] = w.to;
        const key = c1 < c2 || (c1 === c2 && r1 < r2)
            ? `${c1},${r1}-${c2},${r2}`
            : `${c2},${r2}-${c1},${r1}`;
        wallSet.add(key);
    }

    // ¿Hay muro entre la celda (x1,y1) y (x2,y2) adyacentes?
    const wallBlocks = (x1, y1, x2, y2) => {
        let from, to;
        if      (x2 === x1 + 1) { from = [x2, y1];   to = [x2, y1 + 1]; }  // →
        else if (x2 === x1 - 1) { from = [x1, y1];   to = [x1, y1 + 1]; }  // ←
        else if (y2 === y1 + 1) { from = [x1, y2];   to = [x1 + 1, y2]; }  // ↓
        else if (y2 === y1 - 1) { from = [x1, y1];   to = [x1 + 1, y1]; }  // ↑
        else return false;
        const [fc, fr] = from;
        const [tc, tr] = to;
        const key = fc < tc || (fc === tc && fr < tr)
            ? `${fc},${fr}-${tc},${tr}`
            : `${tc},${tr}-${fc},${fr}`;
        return wallSet.has(key);
    };

    const reachable = new Set();
    const dist      = new Map();
    const queue     = [[sx, sy, 0]];
    dist.set(`${sx},${sy}`, 0);

    while (queue.length) {
        const [x, y, d] = queue.shift();
        reachable.add(`${x},${y}`);
        if (d >= maxCells) continue;
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
            if (wallBlocks(x, y, nx, ny)) continue;
            if (obstacles.has(`${nx},${ny}`)) continue;
            const k = `${nx},${ny}`;
            const nd = d + 1;
            if (!dist.has(k) || dist.get(k) > nd) {
                dist.set(k, nd);
                queue.push([nx, ny, nd]);
            }
        }
    }
    return reachable;
}

// ── Carta de personaje — estética de la web (pergamino / dungeon) ────────────

export function CharacterCard({ character: c, token, x, y }) {
    if (!c) return null;

    const avatarUrl = c.avatar?.cloudinaryUrl || c.avatar || null;
    const hp        = typeof c.hitPoints === "object" ? c.hitPoints : { current: c.hitPoints, max: c.hitPoints };
    const ac        = c.combatStats?.armorClass ?? "—";
    const scores    = c.abilityScores ?? {};
    const cardW  = 270;

    return (
        <div style={{
            position:      "fixed",
            left:          Math.min(x + 18, window.innerWidth - cardW - 16),
            top:           Math.max(y - 16, 8),
            width:         cardW,
            zIndex:        500,
            pointerEvents: "none",
            fontFamily:    "'Cinzel', serif",
            background:    "var(--parchment-dark, #e8d4b0)",
            border:        "2px solid var(--gold, #b8860b)",
            borderRadius:  4,
            boxShadow:     "0 6px 24px rgba(0,0,0,0.45), inset 0 0 30px rgba(201,181,142,0.3)",
            overflow:      "hidden"
        }}>
            {/* Franja dorada superior */}
            <div style={{ height: 4, background: "linear-gradient(90deg, transparent, var(--gold, #b8860b) 20%, var(--gold, #b8860b) 80%, transparent)", opacity: 0.7 }} />

            {/* Cabecera: avatar + nombre */}
            <div style={{ display: "flex", gap: "0.6rem", padding: "0.65rem 0.75rem 0.5rem" }}>
                {avatarUrl ? (
                    <img
                        src={avatarUrl}
                        alt={c.name}
                        style={{ width: 64, height: 64, objectFit: "cover", objectPosition: "top", borderRadius: 2, border: "1px solid var(--gold, #b8860b)", flexShrink: 0 }}
                    />
                ) : (
                    <div style={{ width: 64, height: 64, background: "var(--parchment, #f5e9d4)", border: "1px solid var(--parchment-shadow, #c4a878)", borderRadius: 2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.8rem", flexShrink: 0 }}>
                        🧙
                    </div>
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--ink, #3d2817)", textTransform: "uppercase", letterSpacing: "0.06em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {c.name}
                    </div>
                    <div style={{ fontSize: "0.65rem", color: "var(--ink-faded, #8b6f47)", marginTop: "0.1rem", fontFamily: "'EB Garamond', serif" }}>
                        {c.charClass} · Nivel {c.level}
                    </div>
                    {/* HP y CA */}
                    <div style={{ display: "flex", gap: "0.35rem", marginTop: "0.4rem" }}>
                        <span style={{ background: "rgba(139,0,0,0.12)", border: "1px solid var(--blood, #8b0000)", borderRadius: 3, padding: "0.1rem 0.35rem", fontSize: "0.65rem", color: "var(--blood, #8b0000)", fontFamily: "'EB Garamond', serif" }}>
                            ♥ {hp.current ?? "—"}/{hp.max ?? "—"}
                        </span>
                        <span style={{ background: "rgba(184,134,11,0.12)", border: "1px solid var(--gold, #b8860b)", borderRadius: 3, padding: "0.1rem 0.35rem", fontSize: "0.65rem", color: "var(--gold, #b8860b)", fontFamily: "'EB Garamond', serif" }}>
                            CA {ac}
                        </span>
                    </div>
                </div>
            </div>

            {/* Atributos */}
            <div style={{ margin: "0 0.75rem 0.65rem", border: "1px solid var(--parchment-shadow, #c4a878)", borderRadius: 3, padding: "0.4rem 0.3rem", background: "rgba(255,255,255,0.25)" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", textAlign: "center", gap: "0.15rem" }}>
                    {Object.entries(ABILITY_LABELS).map(([key, label]) => (
                        <div key={key}>
                            <div style={{ fontSize: "0.5rem", color: "var(--gold, #b8860b)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</div>
                            <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ink, #3d2817)" }}>{scores[key] ?? 10}</div>
                            <div style={{ fontSize: "0.58rem", color: "var(--ink-faded, #8b6f47)", fontFamily: "'EB Garamond', serif" }}>{mod(scores[key])}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Notas del token */}
            {token?.notes && (
                <div style={{ margin: "0 0.75rem 0.6rem", fontSize: "0.65rem", color: "var(--ink-faded, #8b6f47)", fontFamily: "'EB Garamond', serif", fontStyle: "italic", borderTop: "1px dashed var(--parchment-shadow, #c4a878)", paddingTop: "0.35rem" }}>
                    {token.notes}
                </div>
            )}

            {/* Franja dorada inferior */}
            <div style={{ height: 4, background: "linear-gradient(90deg, transparent, var(--gold, #b8860b) 20%, var(--gold, #b8860b) 80%, transparent)", opacity: 0.7 }} />
        </div>
    );
}

// ── Precarga de imágenes (igual que en el editor) ───────────────────────────

function preloadImages(sources) {
    const [images, setImages] = useState({});
    useEffect(() => {
        if (!sources.length) return;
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

function useTileImages() {
    return preloadImages(TILE_CATALOG.filter(t => t.img).map(t => ({ key: t.id, src: t.img })));
}

function useTokenImages() {
    return preloadImages(TOKEN_IMAGES.map(t => ({ key: t.img, src: t.img })));
}

// ── Capa de área de movimiento ───────────────────────────────────────────────

function MovementLayer({ selected }) {
    if (!selected) return null;
    const { token, reachable, wallBlocked } = selected;
    if (!reachable) return null;

    const rects = [];

    // Celdas alcanzables → verde
    for (const key of reachable) {
        const [c, r] = key.split(",").map(Number);
        const isOrigin = c === token.x && r === token.y;
        rects.push(
            <Rect
                key={`mv-${key}`}
                x={c * CELL} y={r * CELL}
                width={CELL} height={CELL}
                fill={isOrigin ? "rgba(255,215,0,0.18)" : "rgba(70,190,70,0.22)"}
                stroke={isOrigin ? "rgba(255,215,0,0.85)" : "rgba(70,190,70,0.7)"}
                strokeWidth={isOrigin ? 2 : 0.8}
                listening={false}
            />
        );
    }

    // Celdas bloqueadas por muro dentro del rango → rojo
    if (wallBlocked) {
        for (const key of wallBlocked) {
            const [c, r] = key.split(",").map(Number);
            rects.push(
                <Rect
                    key={`mvb-${key}`}
                    x={c * CELL} y={r * CELL}
                    width={CELL} height={CELL}
                    fill="rgba(200,50,50,0.18)"
                    stroke="rgba(200,50,50,0.65)"
                    strokeWidth={0.8}
                    listening={false}
                />
            );
        }
    }

    return <>{rects}</>;
}

// ── Token visual ────────────────────────────────────────────────────────────

function TokenShape({ token, tokenImg, hp, draggable, onDragEnd, onHover, onHoverEnd, onSelect, isActiveTurn, pulse, conditions = [] }) {
    const r = CELL / 2 - 3;
    // Borde: turno activo → parpadeo oro/naranja; ficha que puedes mover → dorado
    const stroke = isActiveTurn ? (pulse ? "#ffd700" : "#ff8800") : draggable ? "#ffd700" : undefined;
    return (
        <Group
            x={token.x * CELL}
            y={token.y * CELL}
            draggable={draggable}
            onDragEnd={onDragEnd}
            onClick={e => { e.cancelBubble = true; onSelect?.(); }}
            onMouseEnter={onHover}
            onMouseLeave={onHoverEnd}
        >
            {/* Halo cuando es el turno activo */}
            {isActiveTurn && (
                <Circle x={CELL/2} y={CELL/2} radius={r+4}
                    stroke="#ffd700" strokeWidth={pulse ? 2 : 1} opacity={pulse ? 0.7 : 0.3} />
            )}
            <TokenFigure token={token} tokenImg={tokenImg} size={CELL}
                stroke={stroke} strokeWidth={isActiveTurn ? 3 : undefined} shadowBlur={isActiveTurn ? 8 : 4} />
            {conditions.length > 0 && (
                <Text x={CELL-10} y={-3} text={conditionById(conditions[0])?.icon ?? "⚡"} fontSize={11} />
            )}
            {hp !== undefined && (
                <Text x={-4} y={-4} text={String(hp)} fontSize={10} fontStyle="bold"
                    fill="#ffffff" shadowColor="black" shadowBlur={2} shadowOpacity={1} />
            )}
            <Text x={-CELL/2} y={CELL} width={CELL*2} text={token.name} fontSize={8} fill="#ffffff"
                align="center" shadowColor="black" shadowBlur={3} shadowOpacity={0.9} />
        </Group>
    );
}

// ── Encaje del mapa en pantalla ─────────────────────────────────────────────

function ViewButtons({ viewMode, setViewMode, realScale, fullscreen, toggleFullscreen }) {
    const pressed = (on) => on ? { borderColor: "#daa520", color: "#daa520" } : undefined;
    return (
        <>
            <button className="btn btn-small" style={pressed(viewMode === "fit")}
                title="Ajustar el mapa a la pantalla" onClick={() => setViewMode("fit")}>
                Ajustar
            </button>
            {realScale && (
                <button className="btn btn-small" style={pressed(viewMode === "real")}
                    title="Casillas de 1 pulgada en la tele para la que se hizo el mapa"
                    onClick={() => setViewMode("real")}>
                    Tamaño real
                </button>
            )}
            <button className="btn btn-small" onClick={toggleFullscreen}
                title={fullscreen ? "Salir de pantalla completa" : "Pantalla completa"}>
                {fullscreen ? "Salir ⛶" : "⛶"}
            </button>
        </>
    );
}

// ── Vista principal ─────────────────────────────────────────────────────────

export default function MapViewPage() {
    const { campaignId, sessionId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate            = useNavigate();
    const token               = localStorage.getItem("token");

    const [mapData,    setMapData]    = useState(null);
    const [self,       setSelf]       = useState(null); // { isDM, characterId } que asigna el servidor
    const [myMaps,     setMyMaps]     = useState([]);
    const [presence,   setPresence]   = useState([]);
    const [error,      setError]      = useState("");
    const [hovered,    setHovered]    = useState(null); // { token, character, x, y }
    const [selectedId, setSelected]   = useState(null); // ficha cuya área de movimiento se muestra
    const [warning,    setWarning]    = useState("");
    const [attackOptions, setAttackOptions] = useState(null); // { tokenId, attacks }
    const [combat,     setCombat]     = useState(null); // estado de combate

    const [pulse,      setPulse]      = useState(false);  // parpadeo del turno activo
    const tileImages  = useTileImages();
    const tokenImages = useTokenImages();
    const assetPack   = useAssetPack();

    const isDM     = Boolean(self?.isDM);
    const myCharId = self?.characterId ?? null;

    const stageRef = useRef(null);
    const [scale,  setScale]  = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const isPanning = useRef(false);
    const lastPos   = useRef(null);

    // Encaje del mapa: "fit" llena el hueco, "real" casillas de 1 pulgada (mapas para
    // miniaturas), "free" lo que deje el usuario con la rueda o arrastrando
    const rootRef = useRef(null);
    const [canvasEl,  setCanvasEl]  = useState(null);
    const [stageSize, setStageSize] = useState({ width: window.innerWidth, height: window.innerHeight - 44 });
    const [viewMode,  setViewMode]  = useState("fit");
    const [fullscreen, setFullscreen] = useState(false);

    useEffect(() => {
        if (!canvasEl) return;
        const measure = () => setStageSize({ width: canvasEl.clientWidth, height: canvasEl.clientHeight });
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(canvasEl);
        return () => observer.disconnect();
    }, [canvasEl]);

    useEffect(() => {
        const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener("fullscreenchange", onChange);
        return () => document.removeEventListener("fullscreenchange", onChange);
    }, []);

    const toggleFullscreen = () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else rootRef.current?.requestFullscreen?.().catch(() => {});
    };

    const realScale = realSizeScale(mapData?.display, CELL);

    // Al cambiar de mapa: tamaño real si es para miniaturas y estamos en esa pantalla
    useEffect(() => {
        if (!mapData?._id) return;
        setViewMode(realScale && isSameScreen(mapData.display) ? "real" : "fit");
    }, [mapData?._id]);

    const mapCols = mapData?.grid?.cols ?? 20;
    const mapRows = mapData?.grid?.rows ?? 15;
    useEffect(() => {
        if (viewMode === "free" || !stageSize.width || !stageSize.height) return;
        const w = mapCols * CELL;
        const h = mapRows * CELL;
        const next = viewMode === "real" && realScale
            ? realScale
            : Math.min(stageSize.width / w, stageSize.height / h);
        setScale(next);
        setOffset({ x: (stageSize.width - w * next) / 2, y: (stageSize.height - h * next) / 2 });
    }, [viewMode, stageSize.width, stageSize.height, mapCols, mapRows, realScale]);

    // Parpadeo del turno activo
    useEffect(() => {
        if (!combat?.active) return;
        const interval = setInterval(() => setPulse(p => !p), 600);
        return () => clearInterval(interval);
    }, [combat?.active]);
    const { emitTokenMoved, emitSetMap, combat: socketCombat } = useSessionSocket(campaignId, sessionId, token, {
        onSelfInfo: setSelf,
        onMapSync: (data) => {
            setMapData(data);
            setSelected(null);
            setHovered(null);
            setError("");
        },
        onTokenMoved: ({ tokenId, x, y }) => {
            setMapData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    tokens: prev.tokens.map(t => t.id === tokenId ? { ...t, x, y } : t)
                };
            });
        },
        onPresence:    setPresence,
        onCombatState: setCombat,
        onWarning:     setWarning,
        onAttackOptions: setAttackOptions,
        onError:       setError
    });

    useEffect(() => {
        if (!warning) return;
        const timer = setTimeout(() => setWarning(""), 8000);
        return () => clearTimeout(timer);
    }, [warning]);

    // El DM puede elegir entre sus mapas; ?map=… abre la sala directamente en uno
    useEffect(() => {
        if (!isDM) return;
        mapsApi.list().then(setMyMaps).catch(() => {});
        const wanted = searchParams.get("map");
        if (wanted) {
            emitSetMap(wanted);
            setSearchParams({}, { replace: true });
        }
    }, [isDM]);

    const handleTokenDragEnd = useCallback((tokenId, e) => {
        if (!mapData) return;
        const { cols, rows } = mapData.grid;
        const newX = Math.max(0, Math.min(cols - 1, Math.round(e.target.x() / CELL)));
        const newY = Math.max(0, Math.min(rows - 1, Math.round(e.target.y() / CELL)));

        e.target.x(newX * CELL);
        e.target.y(newY * CELL);
        emitTokenMoved(mapData._id, tokenId, newX, newY);
        setMapData(prev => ({
            ...prev,
            tokens: prev.tokens.map(t => t.id === tokenId ? { ...t, x: newX, y: newY } : t)
        }));
    }, [mapData, emitTokenMoved]);

    // Zoom con rueda
    const handleWheel = (e) => {
        e.evt.preventDefault();
        const stage = stageRef.current;
        const oldScale = scale;
        const pointer = stage.getPointerPosition();
        const factor  = e.evt.deltaY < 0 ? 1.1 : 0.9;
        const newScale = Math.max(0.1, Math.min(4, oldScale * factor));
        setViewMode("free");
        const mousePointTo = {
            x: (pointer.x - offset.x) / oldScale,
            y: (pointer.y - offset.y) / oldScale
        };
        setOffset({
            x: pointer.x - mousePointTo.x * newScale,
            y: pointer.y - mousePointTo.y * newScale
        });
        setScale(newScale);
    };

    const handleMouseDown = (e) => {
        if (e.evt.button === 2 || e.evt.button === 1) {
            isPanning.current = true;
            lastPos.current = { x: e.evt.clientX, y: e.evt.clientY };
            setViewMode("free");
        }
    };
    const handleMouseMove = (e) => {
        if (!isPanning.current) return;
        const dx = e.evt.clientX - lastPos.current.x;
        const dy = e.evt.clientY - lastPos.current.y;
        lastPos.current = { x: e.evt.clientX, y: e.evt.clientY };
        setOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
    };
    const handleMouseUp = () => { isPanning.current = false; };

    if (!self) return (
        <div style={{ position: "fixed", inset: 0, zIndex: 300, background: "#1a1208", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#e8d5b7", gap: "1rem" }}>
            <div style={{ fontSize: "2rem" }}>⚔️</div>
            <p style={{ fontFamily: "Cinzel, serif" }}>Conectando a la sala…</p>
            {error && <p style={{ color: "#cc4444", fontSize: "0.9rem" }}>{error}</p>}
            <button onClick={() => navigate("/campaigns")} style={{ marginTop: "1rem", padding: "0.5rem 1rem", background: "transparent", border: "1px solid #887755", color: "#887755", borderRadius: 4, cursor: "pointer" }}>
                Volver
            </button>
        </div>
    );

    const { grid, terrain = [], walls = [], tokens = [], props = [], tileRot = {} } = mapData ?? {};
    const cols   = grid?.cols ?? 20;
    const rows   = grid?.rows ?? 15;
    const stageW = cols * CELL;
    const stageH = rows * CELL;

    // Área de movimiento: orientativa, no impide mover. En combate descuenta lo gastado.
    const area = (() => {
        const t = tokens.find(x => x.id === selectedId);
        if (!t) return null;
        const entry = combat?.active ? combat.entries.find(e => e.tokenId === t.id) : null;
        const cells = entry ? Math.max(0, Math.floor((entry.movement.max - entry.movement.used) / 5)) : speedCells(t);
        const reachable = buildReachable(t.x, t.y, cells, walls, cols, rows, obstacleCells({ props, terrain }));
        const wallBlocked = [...buildRange(t.x, t.y, cells, cols, rows)].filter(k => !reachable.has(k));
        return { token: t, reachable, wallBlocked };
    })();

    const canDragToken = (token) => {
        if (isDM) return true;
        if (!myCharId || !token.character) return false;
        // token.character puede ser ObjectId string o un objeto populado { _id, ... }
        const charId = (token.character?._id || token.character)?.toString?.();
        return charId === myCharId.toString();
    };

    return (
        <div ref={rootRef} style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", flexDirection: "column", background: "#1a1208" }}>
            {/* En pantalla completa la barra se esconde y quedan estos botones en una esquina */}
            {fullscreen && mapData && (
                <div className="map-view-float" style={{ position: "absolute", top: 8, right: 8, zIndex: 10, display: "flex", gap: "0.35rem", opacity: 0.35, transition: "opacity 0.2s" }}
                    onMouseEnter={e => { e.currentTarget.style.opacity = 1; }}
                    onMouseLeave={e => { e.currentTarget.style.opacity = 0.35; }}>
                    <ViewButtons viewMode={viewMode} setViewMode={setViewMode} realScale={realScale}
                        fullscreen={fullscreen} toggleFullscreen={toggleFullscreen} />
                </div>
            )}

            {/* Barra superior */}
            {!fullscreen && <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.45rem 0.75rem", background: "#221a0e", borderBottom: "1px solid #3a2e1a" }}>
                <button className="btn btn-small" onClick={() => navigate("/campaigns")}>← Salir</button>
                <span style={{ color: "#e8d5b7", fontFamily: "Cinzel, serif", fontSize: "0.95rem", flex: 1 }}>
                    {mapData?.name ?? "Sala sin mapa"}
                </span>
                {isDM && (
                    <>
                        <select aria-label="Mapa de la sala" value={mapData?._id ?? ""}
                            disabled={combat?.active}
                            title={combat?.active ? "Termina el combate para cambiar de mapa" : "Cambiar el mapa para todos"}
                            onChange={e => e.target.value && emitSetMap(e.target.value)}
                            style={{ maxWidth: 220, fontSize: "0.8rem" }}>
                            <option value="">Elegir mapa…</option>
                            {myMaps.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
                        </select>
                        {mapData && (
                            <button className="btn btn-small"
                                onClick={() => navigate(`/maps/${mapData._id}/edit?campaign=${campaignId}&sala=${sessionId}`)}>
                                Editar mapa
                            </button>
                        )}
                        <button className="btn btn-small"
                            onClick={() => navigator.clipboard?.writeText(window.location.origin + window.location.pathname)}>
                            Copiar enlace
                        </button>
                    </>
                )}
                {/* Presencia */}
                <div style={{ display: "flex", gap: "0.3rem", alignItems: "center" }}>
                    {presence.map(p => (
                        <span key={p.userId} title={p.username}
                            style={{ width: 28, height: 28, borderRadius: "50%", background: "#3a2e1a", border: "1px solid #887755", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.7rem", color: "#e8d5b7", fontFamily: "Cinzel, serif" }}>
                            {p.username.slice(0, 2).toUpperCase()}
                        </span>
                    ))}
                </div>
                {mapData && (
                    <ViewButtons viewMode={viewMode} setViewMode={setViewMode} realScale={realScale}
                        fullscreen={fullscreen} toggleFullscreen={toggleFullscreen} />
                )}
                {error && <span style={{ color: "#cc4444", fontSize: "0.8rem" }}>{error}</span>}
            </div>}

            {warning && (
                <div role="alert" style={{ flexShrink: 0, padding: "0.4rem 0.75rem", background: "#5a2d00", color: "#ffd9a0", fontSize: "0.85rem" }}>
                    ⚠️ {warning}
                </div>
            )}

            {/* Carta de personaje al hover */}
            {hovered && (
                <CharacterCard
                    character={hovered.character}
                    token={hovered.token}
                    x={hovered.x}
                    y={hovered.y}
                />
            )}

            {/* Fila: tracker + canvas */}
            <div style={{ flex: 1, display: "flex", flexDirection: "row", minHeight: 0 }}>
            {/* Rastreador: el DM lo tiene siempre; los jugadores, durante el combate */}
            {/* En pantalla completa flota sobre el mapa y solo durante el combate */}
            {mapData && (fullscreen ? combat?.active : (isDM || combat?.active)) && (
                <div style={fullscreen ? { position: "absolute", top: 0, left: 0, bottom: 0, zIndex: 5, display: "flex", opacity: 0.92 } : { display: "contents" }}>
                <InitiativeTracker
                    combat={combat}
                    tokens={tokens}
                    isDM={isDM}
                    myCharId={myCharId}
                    socketCombat={socketCombat}
                    attackOptions={attackOptions}
                    onClearAttackOptions={() => setAttackOptions(null)}
                />
                </div>
            )}

            {/* Canvas */}
            <div ref={setCanvasEl} style={{ flex: 1, minWidth: 0, overflow: "hidden", background: "#0e0e0e" }}
                onContextMenu={e => e.preventDefault()}>
                {!mapData && (
                    <p style={{ color: "#887755", textAlign: "center", marginTop: "3rem", fontFamily: "Cinzel, serif" }}>
                        {isDM ? "Elige un mapa arriba para empezar." : "Esperando a que el DM elija un mapa…"}
                    </p>
                )}
                {mapData && <Stage
                    ref={stageRef}
                    width={stageSize.width}
                    height={stageSize.height}
                    scaleX={scale} scaleY={scale}
                    x={offset.x} y={offset.y}
                    onWheel={handleWheel}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onClick={() => setSelected(null)}
                >
                    {/* Terrain */}
                    <Layer listening={false}>
                        {terrain.map((row, r) =>
                            row.map((tileId, c) => {
                                const tile = assetPack.tileById[tileId] || TILE_DEFAULT;
                                const img  = tileImages[tileId] || assetPack.images[tileId];
                                const rot = tileRot[`${c},${r}`];
                                return img ? (
                                    rot
                                        ? <KonvaImage key={`${r}-${c}`} x={c*CELL + CELL/2} y={r*CELL + CELL/2} offsetX={CELL/2} offsetY={CELL/2} rotation={rot} width={CELL} height={CELL} image={img} />
                                        : <KonvaImage key={`${r}-${c}`} x={c*CELL} y={r*CELL} width={CELL} height={CELL} image={img} />
                                ) : (
                                    <Rect key={`${r}-${c}`} x={c*CELL} y={r*CELL} width={CELL} height={CELL} fill={tile.color} />
                                );
                            })
                        )}

                        {/* Rejilla */}
                        {Array.from({ length: rows + 1 }, (_, r) => (
                            <Line key={`h${r}`} points={[0, r*CELL, stageW, r*CELL]} stroke="#ffffff" strokeWidth={0.4} opacity={0.12} />
                        ))}
                        {Array.from({ length: cols + 1 }, (_, c) => (
                            <Line key={`v${c}`} points={[c*CELL, 0, c*CELL, stageH]} stroke="#ffffff" strokeWidth={0.4} opacity={0.12} />
                        ))}
                    </Layer>

                    {/* Decoración */}
                    <PropsLayer props={props} assetPack={assetPack} />

                    {/* Walls */}
                    <Layer listening={false}>
                        {walls.map((w, i) => (
                            <Line key={i} points={[w.from[0]*CELL, w.from[1]*CELL, w.to[0]*CELL, w.to[1]*CELL]}
                                stroke="#cc4400" strokeWidth={3} lineCap="round" />
                        ))}
                    </Layer>

                    {/* Área de movimiento del token seleccionado */}
                    <Layer listening={false}>
                        <MovementLayer selected={area} />
                    </Layer>

                    {/* Tokens */}
                    <Layer>
                        {[...tokens].sort((a, b) => a.y - b.y).map(t => {
                            const tokenImg    = t.tokenImg ? tokenImages[t.tokenImg] || assetPack.images[t.tokenImg] : null;
                            const draggable   = canDragToken(t);
                            const character   = t.character && typeof t.character === "object" ? t.character : null;
                            const activeEntry = combat?.active ? combat.entries[combat.currentIndex] : null;
                            const isActiveTurn = activeEntry?.tokenId === t.id;
                            const entry       = combat?.active ? combat.entries.find(e => e.tokenId === t.id) : null;
                            const conditions  = entry?.conditions ?? character?.conditions ?? [];
                            const hp          = entry?.hp.current ?? character?.hitPoints?.current ?? t.hp?.current;
                            return (
                                <TokenShape
                                    key={t.id}
                                    token={t}
                                    tokenImg={tokenImg}
                                    hp={hp}
                                    draggable={draggable}
                                    isActiveTurn={isActiveTurn}
                                    pulse={pulse}
                                    conditions={conditions}
                                    onDragEnd={draggable ? (e) => handleTokenDragEnd(t.id, e) : undefined}
                                    onHover={character ? (e) => {
                                        const pos = e.target.getStage().getPointerPosition();
                                        const container = e.target.getStage().container().getBoundingClientRect();
                                        setHovered({ token: t, character, x: container.left + pos.x, y: container.top + pos.y });
                                    } : undefined}
                                    onHoverEnd={() => setHovered(null)}
                                    onSelect={t.kind !== "object" ? () => setSelected(prev => prev === t.id ? null : t.id) : undefined}
                                />
                            );
                        })}
                    </Layer>
                </Stage>}
            </div>
            </div>{/* fin fila tracker+canvas */}
        </div>
    );
}
