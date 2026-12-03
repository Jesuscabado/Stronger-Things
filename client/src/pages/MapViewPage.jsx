import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Stage, Layer, Rect, Line, Group, Circle, Text, Image as KonvaImage } from "react-konva";
import { useAuth } from "../context/AuthContext.jsx";
import { useMapSocket } from "../hooks/useMapSocket.js";
import InitiativeTracker from '../components/combat/InitiativeTracker.jsx';
import { TILE_CATALOG, TILE_BY_ID, TILE_DEFAULT, TOKEN_IMAGES } from "../utils/tileCatalog.js";
import { parseSpeedFeet } from "../utils/speed.js";
import { charactersApi } from "../api/characters.js";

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
function buildReachable(sx, sy, maxCells, walls, cols, rows) {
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

function TokenShape({ token, tokenImg, draggable, onDragEnd, onHover, onHoverEnd, onSelect, isActiveTurn, pulse, conditions = [] }) {
    const r = CELL / 2 - 3;
    // Color del borde: turno activo → parpadeo oro/naranja; propio → dorado; resto → blanco
    const borderColor = isActiveTurn ? (pulse ? "#ffd700" : "#ff8800") : draggable ? "#ffd700" : "#ffffff";
    const borderWidth = isActiveTurn ? 3 : draggable ? 2.5 : 1.5;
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
                    fill="transparent" stroke="#ffd700" strokeWidth={pulse ? 2 : 1} opacity={pulse ? 0.7 : 0.3} />
            )}
            <Circle x={CELL/2} y={CELL/2} radius={r} fill={token.color}
                shadowColor="black" shadowBlur={isActiveTurn ? 8 : 4} shadowOpacity={0.5} />
            {tokenImg && (
                <Group clipFunc={ctx => ctx.arc(CELL/2, CELL/2, r, 0, Math.PI*2)}>
                    <KonvaImage x={CELL/2-r} y={CELL/2-r} width={r*2} height={r*2} image={tokenImg} />
                </Group>
            )}
            <Circle x={CELL/2} y={CELL/2} radius={r} fill="transparent"
                stroke={borderColor} strokeWidth={borderWidth} />
            {/* Icono de condición (primera condición activa) */}
            {conditions.length > 0 && (
                <Text x={CELL-8} y={0} text={conditions[0] === "unconscious" ? "💀" : conditions[0] === "poisoned" ? "🤢" : conditions[0] === "concentration" ? "🔮" : "⚡"}
                    fontSize={10} align="center" />
            )}
            {token.hp?.current !== undefined && (
                <Text x={CELL/2-r} y={CELL/2-6} width={r*2}
                    text={String(token.hp.current)} fontSize={10} fontStyle="bold"
                    fill="#ffffff" align="center" />
            )}
            <Text x={CELL/2-r} y={CELL-12} width={r*2}
                text={token.name} fontSize={8} fill="#ffffff" align="center" />
        </Group>
    );
}

// ── Vista principal ─────────────────────────────────────────────────────────

export default function MapViewPage() {
    const { id: mapId }       = useParams();
    const [searchParams]      = useSearchParams();
    const campaignId          = searchParams.get("campaign");
    const navigate            = useNavigate();
    const { user }            = useAuth();
    const token               = localStorage.getItem("token");

    const [mapData,    setMapData]    = useState(null);
    const [presence,   setPresence]   = useState([]);
    const [error,      setError]      = useState("");
    const [connected,  setConnected]  = useState(false);
    const [myCharId,   setMyCharId]   = useState(null);
    const [myChars,    setMyChars]    = useState([]);
    const [showCharPicker, setShowCharPicker] = useState(false);
    const [hovered,    setHovered]    = useState(null); // { token, character, x, y }
    const [selected,   setSelected]   = useState(null); // token seleccionado para mostrar área de movimiento
    const [combat,     setCombat]     = useState(null); // estado de combate

    const [pulse,      setPulse]      = useState(false);  // parpadeo del turno activo
    const tileImages  = useTileImages();
    const tokenImages = useTokenImages();

    const stageRef = useRef(null);
    const [scale,  setScale]  = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const isPanning = useRef(false);
    const lastPos   = useRef(null);

    // Si viene con contexto de campaña, el servidor resuelve el personaje automáticamente.
    // Sin campaña, el jugador elige su personaje manualmente.
    useEffect(() => {
        if (campaignId) return; // el socket lo resuelve solo
        charactersApi.list().then(chars => {
            setMyChars(chars);
            if (chars.length === 1) setMyCharId(chars[0]._id);
            else if (chars.length > 1) setShowCharPicker(true);
        }).catch(() => {});
    }, [campaignId]);

    // Parpadeo del turno activo
    useEffect(() => {
        if (!combat?.active) return;
        const interval = setInterval(() => setPulse(p => !p), 600);
        return () => clearInterval(interval);
    }, [combat?.active]);
    const { emitTokenMoved, combat: socketCombat } = useMapSocket(mapId, token, myCharId, campaignId, {
        onMapSync: (data) => {
            setMapData(data);
            setConnected(true);
        },
        onSelfInfo: ({ characterId, isDM: serverIsDM }) => {
            if (characterId) setMyCharId(characterId);
        },
        onTokenMoved: ({ tokenId, x, y }) => {
            setMapData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    tokens: prev.tokens.map(t => t.id === tokenId ? { ...t, x, y } : t)
                };
            });
            // Si el token seleccionado fue movido por otro, actualiza su posición
            setSelected(prev => {
                if (!prev || prev.id !== tokenId) return prev;
                const newToken  = { ...prev.token, x, y };
                const cells     = speedCells(newToken);
                return { ...prev, token: newToken };
            });
        },
        onDmUpdate: (patch) => {
            setMapData(prev => {
                if (!prev) return prev;
                return { ...prev, ...patch };
            });
        },
        onPresence:    setPresence,
        onCombatState: setCombat,
        onError:       setError
    });

    const handleTokenDragEnd = useCallback((tokenId, e) => {
        if (!mapData) return;
        const { cols, rows } = mapData.grid;
        const newX = Math.max(0, Math.min(cols - 1, Math.round(e.target.x() / CELL)));
        const newY = Math.max(0, Math.min(rows - 1, Math.round(e.target.y() / CELL)));

        // Si el token tiene área de movimiento activa, restringir al set alcanzable
        if (selected && selected.id === tokenId && selected.reachable) {
            if (!selected.reachable.has(`${newX},${newY}`)) {
                // Snap de vuelta a la posición de origen
                e.target.x(selected.token.x * CELL);
                e.target.y(selected.token.y * CELL);
                return;
            }
            // Movimiento válido: recalcular área desde nueva posición
            const movedToken = mapData.tokens.find(t => t.id === tokenId);
            const cells      = movedToken ? speedCells(movedToken) : 6;
            const reachable  = buildReachable(newX, newY, cells, mapData.walls ?? [], cols, rows);
            const inRange    = buildRange(newX, newY, cells, cols, rows);
            const wallBlocked = new Set([...inRange].filter(k => !reachable.has(k) && k !== `${newX},${newY}`));
            setSelected(prev => prev?.id === tokenId
                ? { ...prev, token: { ...prev.token, x: newX, y: newY }, reachable, wallBlocked }
                : prev
            );
        }

        e.target.x(newX * CELL);
        e.target.y(newY * CELL);
        emitTokenMoved(tokenId, newX, newY);
        setMapData(prev => ({
            ...prev,
            tokens: prev.tokens.map(t => t.id === tokenId ? { ...t, x: newX, y: newY } : t)
        }));
    }, [mapData, emitTokenMoved, selected]);

    // Zoom con rueda
    const handleWheel = (e) => {
        e.evt.preventDefault();
        const stage = stageRef.current;
        const oldScale = scale;
        const pointer = stage.getPointerPosition();
        const factor  = e.evt.deltaY < 0 ? 1.1 : 0.9;
        const newScale = Math.max(0.3, Math.min(4, oldScale * factor));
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

    // Selector de personaje si el jugador tiene más de uno
    if (showCharPicker) return (
        <div style={{ position: "fixed", inset: 0, background: "#1a1208", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#e8d5b7", gap: "1.25rem", padding: "2rem" }}>
            <div style={{ fontSize: "2rem" }}>🧙</div>
            <p style={{ fontFamily: "Cinzel, serif", fontSize: "1.1rem" }}>¿Con qué personaje te unes?</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", width: "100%", maxWidth: 320 }}>
                {myChars.map(c => (
                    <button key={c._id} onClick={() => { setMyCharId(c._id); setShowCharPicker(false); }}
                        style={{ padding: "0.75rem 1.25rem", background: "#2e1a0e", border: "1px solid #887755", borderRadius: 6, color: "#e8d5b7", cursor: "pointer", fontFamily: "Cinzel, serif", textAlign: "left", fontSize: "0.95rem" }}>
                        {c.name}
                        <span style={{ color: "#887755", fontSize: "0.78rem", marginLeft: "0.5rem" }}>{c.charClass} Nv.{c.level}</span>
                    </button>
                ))}
                <button onClick={() => { setMyCharId(null); setShowCharPicker(false); }}
                    style={{ padding: "0.5rem", background: "transparent", border: "none", color: "#887755", cursor: "pointer", fontSize: "0.85rem" }}>
                    Entrar solo como espectador
                </button>
            </div>
        </div>
    );

    if (!connected) return (
        <div style={{ position: "fixed", inset: 0, background: "#1a1208", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#e8d5b7", gap: "1rem" }}>
            <div style={{ fontSize: "2rem" }}>⚔️</div>
            <p style={{ fontFamily: "Cinzel, serif" }}>Conectando a la sala…</p>
            {error && <p style={{ color: "#cc4444", fontSize: "0.9rem" }}>{error}</p>}
            <button onClick={() => navigate("/")} style={{ marginTop: "1rem", padding: "0.5rem 1rem", background: "transparent", border: "1px solid #887755", color: "#887755", borderRadius: 4, cursor: "pointer" }}>
                Volver
            </button>
        </div>
    );

    const { grid, terrain = [], walls = [], tokens = [] } = mapData;
    const cols   = grid?.cols ?? 20;
    const rows   = grid?.rows ?? 15;
    const stageW = cols * CELL;
    const stageH = rows * CELL;

    const isDM = mapData.dm === user?._id || mapData.dm?._id === user?._id || mapData.dm?.toString?.() === user?._id?.toString?.();

    const canDragToken = (token) => {
        if (isDM) return true;
        if (!myCharId || !token.character) return false;
        // token.character puede ser ObjectId string o un objeto populado { _id, ... }
        const charId = (token.character?._id || token.character)?.toString?.();
        return charId === myCharId.toString();
    };

    return (
        <div style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", flexDirection: "column", background: "#1a1208" }}>
            {/* Barra superior */}
            <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.45rem 0.75rem", background: "#221a0e", borderBottom: "1px solid #3a2e1a" }}>
                <button className="btn btn-small" onClick={() => navigate(isDM ? "/maps" : "/")} >← Salir</button>
                <span style={{ color: "#e8d5b7", fontFamily: "Cinzel, serif", fontSize: "0.95rem", flex: 1 }}>
                    {mapData.name}
                </span>
                {/* Presencia */}
                <div style={{ display: "flex", gap: "0.3rem", alignItems: "center" }}>
                    {presence.map(p => (
                        <span key={p.userId} title={p.username}
                            style={{ width: 28, height: 28, borderRadius: "50%", background: "#3a2e1a", border: "1px solid #887755", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.7rem", color: "#e8d5b7", fontFamily: "Cinzel, serif" }}>
                            {p.username.slice(0, 2).toUpperCase()}
                        </span>
                    ))}
                </div>
                {error && <span style={{ color: "#cc4444", fontSize: "0.8rem" }}>{error}</span>}
            </div>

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
            {/* Combat tracker (jugador) — solo visible si hay combate activo */}
            {combat?.active && (
                <InitiativeTracker
                    combat={combat}
                    tokens={mapData?.tokens ?? []}
                    isDM={false}
                    myCharId={myCharId}
                    socketCombat={socketCombat}
                />
            )}

            {/* Canvas */}
            <div style={{ flex: 1, overflow: "hidden", background: "#0e0e0e" }}
                onContextMenu={e => e.preventDefault()}>
                <Stage
                    ref={stageRef}
                    width={window.innerWidth}
                    height={window.innerHeight - 44}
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
                                const tile = TILE_BY_ID[tileId] || TILE_DEFAULT;
                                const img  = tileImages[tileId];
                                return img ? (
                                    <KonvaImage key={`${r}-${c}`} x={c*CELL} y={r*CELL} width={CELL} height={CELL} image={img} />
                                ) : (
                                    <Rect key={`${r}-${c}`} x={c*CELL} y={r*CELL} width={CELL} height={CELL} fill={tile.color} />
                                );
                            })
                        )}
                    </Layer>

                    {/* Grid */}
                    <Layer listening={false}>
                        {Array.from({ length: rows + 1 }, (_, r) => (
                            <Line key={`h${r}`} points={[0, r*CELL, stageW, r*CELL]} stroke="#ffffff" strokeWidth={0.4} opacity={0.12} />
                        ))}
                        {Array.from({ length: cols + 1 }, (_, c) => (
                            <Line key={`v${c}`} points={[c*CELL, 0, c*CELL, stageH]} stroke="#ffffff" strokeWidth={0.4} opacity={0.12} />
                        ))}
                    </Layer>

                    {/* Walls */}
                    <Layer listening={false}>
                        {walls.map((w, i) => (
                            <Line key={i} points={[w.from[0]*CELL, w.from[1]*CELL, w.to[0]*CELL, w.to[1]*CELL]}
                                stroke="#cc4400" strokeWidth={3} lineCap="round" />
                        ))}
                    </Layer>

                    {/* Área de movimiento del token seleccionado */}
                    <Layer listening={false}>
                        <MovementLayer selected={selected} />
                    </Layer>

                    {/* Tokens */}
                    <Layer>
                        {tokens.map(t => {
                            const tokenImg    = t.tokenImg ? tokenImages[t.tokenImg] : null;
                            const draggable   = canDragToken(t);
                            const isPC        = t.kind === "pc" || t.kind === "npc";
                            const isMonster   = t.kind === "monster";
                            const character   = t.character && typeof t.character === "object" ? t.character : null;
                            const activeEntry = combat?.active ? combat.entries[combat.currentIndex] : null;
                            const isActiveTurn = activeEntry?.tokenId === t.id;
                            const conditions  = combat?.entries?.find(e => e.tokenId === t.id)?.conditions ?? [];
                            return (
                                <TokenShape
                                    key={t.id}
                                    token={t}
                                    tokenImg={tokenImg}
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
                                    onSelect={(isPC || isMonster) ? () => {
                                        if (selected?.id === t.id) {
                                            setSelected(null);
                                            return;
                                        }
                                        const cells      = speedCells(t);
                                        const reachable  = buildReachable(t.x, t.y, cells, mapData.walls ?? [], cols, rows);
                                        const inRange    = buildRange(t.x, t.y, cells, cols, rows);
                                        const wallBlocked = new Set([...inRange].filter(k => !reachable.has(k) && k !== `${t.x},${t.y}`));
                                        setSelected({ id: t.id, token: t, reachable, wallBlocked });
                                    } : undefined}
                                />
                            );
                        })}
                    </Layer>
                </Stage>
            </div>
            </div>{/* fin fila tracker+canvas */}
        </div>
    );
}
