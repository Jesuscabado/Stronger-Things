import { useEffect, useMemo, useState } from "react";
import {
    SCREEN_PRESETS, CELL_SIZES, detectScreen, gridForDisplay, pixelsPerInch
} from "../../utils/mapDisplay.js";

const FIXED_SIZES = [
    ["20x15", "Pequeño", "20×15"],
    ["30x20", "Mediano", "30×20"],
    ["40x30", "Grande",  "40×30"]
];

const KINDS = [
    ["fixed",  "Fijo"],
    ["screen", "Para una pantalla"],
    ["mini",   "Tele con miniaturas"]
];

const choiceStyle = (active) => ({
    flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "0.2rem",
    padding: "0.6rem 0.4rem", borderRadius: 6, cursor: "pointer",
    border: `2px solid ${active ? "var(--gold)" : "var(--parchment-shadow)"}`,
    background: active ? "rgba(218,165,32,0.08)" : "transparent"
});

const hint = { fontSize: "max(0.78rem, var(--fs-min))", color: "var(--ink-faded)" };

/**
 * Elige el tamaño de un mapa nuevo: uno fijo, el que llena una pantalla o el que da
 * casillas de 1 pulgada en una tele. Llama a onChange({ cols, rows, display }).
 */
export default function MapSizePicker({ onChange }) {
    const here = useMemo(detectScreen, []);
    const [kind,     setKind]     = useState("fixed");
    const [fixed,    setFixed]    = useState("20x15");
    const [screenId, setScreenId] = useState("detect");
    const [cellId,   setCellId]   = useState("media");
    const [diagonal, setDiagonal] = useState(43);

    const screen = screenId === "detect"
        ? here
        : SCREEN_PRESETS.find(p => `${p.width}x${p.height}` === screenId);

    const diag = Number(diagonal);
    const diagOk = diag >= 10 && diag <= 150;

    const result = useMemo(() => {
        if (kind === "fixed") {
            const [cols, rows] = fixed.split("x").map(Number);
            return { cols, rows, display: null };
        }
        const display = kind === "mini"
            ? { mode: "mini", width: screen.width, height: screen.height, diagonal: diagOk ? diag : 43 }
            : { mode: "screen", width: screen.width, height: screen.height,
                cellRows: CELL_SIZES.find(c => c.id === cellId).rows };
        return { ...gridForDisplay(display), display };
    }, [kind, fixed, screen.width, screen.height, cellId, diag, diagOk]);

    useEffect(() => { onChange(result); }, [result]);

    const ppi = pixelsPerInch(screen.width, screen.height, diagOk ? diag : 43);

    return (
        <div>
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
                {KINDS.map(([id, label]) => (
                    <label key={id} style={choiceStyle(kind === id)}>
                        <input type="radio" name="size-kind" checked={kind === id}
                            onChange={() => setKind(id)} style={{ display: "none" }} />
                        <span style={{ fontWeight: 600, fontSize: "max(0.85rem, var(--fs-min))", textAlign: "center" }}>{label}</span>
                    </label>
                ))}
            </div>

            {kind === "fixed" && (
                <div style={{ display: "flex", gap: "0.5rem" }}>
                    {FIXED_SIZES.map(([val, label, dims]) => (
                        <label key={val} style={choiceStyle(fixed === val)}>
                            <input type="radio" name="size" checked={fixed === val}
                                onChange={() => setFixed(val)} style={{ display: "none" }} />
                            <span style={{ fontWeight: 600, fontSize: "max(0.9rem, var(--fs-min))" }}>{label}</span>
                            <span style={hint}>{dims}</span>
                        </label>
                    ))}
                </div>
            )}

            {kind !== "fixed" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                    <div>
                        <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Pantalla</label>
                        <select value={screenId} onChange={e => setScreenId(e.target.value)} style={{ width: "100%" }}>
                            <option value="detect">Esta pantalla ({here.width} × {here.height})</option>
                            {SCREEN_PRESETS.map(p => (
                                <option key={p.label} value={`${p.width}x${p.height}`}>{p.label}</option>
                            ))}
                        </select>
                    </div>
                    {kind === "screen" ? (
                        <div>
                            <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Casillas</label>
                            <select value={cellId} onChange={e => setCellId(e.target.value)} style={{ width: "100%" }}>
                                {CELL_SIZES.map(c => (
                                    <option key={c.id} value={c.id}>{c.label} ({c.rows} de alto)</option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <div>
                            <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Pulgadas de la tele</label>
                            <input type="number" min={10} max={150} step={1} value={diagonal}
                                onChange={e => setDiagonal(e.target.value)}
                                style={{ width: "100%", boxSizing: "border-box", borderColor: diagOk ? undefined : "var(--blood)" }} />
                        </div>
                    )}
                </div>
            )}

            <p style={{ ...hint, margin: "0.6rem 0 0" }}>
                {kind === "fixed" && "El mapa se ajustará a la pantalla de cada jugador al abrirlo en la sala."}
                {kind === "screen" && <>Mapa de <b>{result.cols} × {result.rows}</b> casillas: llena la pantalla sin bandas.</>}
                {kind === "mini" && (diagOk
                    ? <>Mapa de <b>{result.cols} × {result.rows}</b> casillas de 1 pulgada (2,54 cm, {Math.round(ppi)} px).
                        En la sala, pulsa «Tamaño real» en esa tele.</>
                    : "Indica las pulgadas de la diagonal (entre 10 y 150).")}
            </p>
        </div>
    );
}
