import { useState } from "react";
import { FOREST_TYPES } from "../../../../server/src/shared/mapProps.js";

const GROUP_NAMES = {
    verde: "Verdes", pino: "Pinos", nevado: "Nevados", "otoño": "Otoño", pantano: "Pantano",
    frutales: "Frutales", flores: "En flor", palmeras: "Palmeras", quemado: "Quemados", restos: "Tocones y troncos"
};

const field = { width: "100%", background: "#2e1a0e", color: "#e8d5b7", border: "1px solid #4a3820", borderRadius: 4, padding: "0.25rem", fontSize: "0.72rem", boxSizing: "border-box", margin: 0 };
const button = { ...field, cursor: "pointer" };
const check = { display: "flex", gap: "0.35rem", alignItems: "flex-start", margin: 0, fontSize: "0.68rem", color: "#b8a07a", textTransform: "none", letterSpacing: "normal", cursor: "pointer" };
const title = { fontSize: "0.62rem", color: "#b8860b", textTransform: "uppercase", letterSpacing: "0.06em", margin: "0.5rem 0 0.25rem" };

/** Pestaña "Deco" del editor: generador de bosques y objetos sueltos. */
export default function DecorPanel({ assetPack, selected, onSelect, zone, marking, onMarkZone, onClearZone, onGenerate, onUndo, canUndo, onClear }) {
    const [options, setOptions] = useState({ type: "mixto", density: "media", edgesOnly: false, debris: true, grass: false });
    const set = (key, value) => setOptions(o => ({ ...o, [key]: value }));

    if (!assetPack.assets.length) {
        return (
            <p style={{ fontSize: "0.72rem", color: "#887755", lineHeight: 1.5, margin: 0 }}>
                {assetPack.loaded
                    ? "No hay assets importados. Ejecuta scripts/import-assets.js en la carpeta client."
                    : "Cargando assets…"}
            </p>
        );
    }

    const types = FOREST_TYPES.filter(t => assetPack.assets.some(a => t.groups.includes(a.group)));
    const groups = [...new Set(assetPack.assets.map(a => a.group))];

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
            <div style={{ ...title, marginTop: 0 }}>Generar bosque</div>
            <select aria-label="Tipo de bosque" style={field} value={options.type} onChange={e => set("type", e.target.value)}>
                {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <select aria-label="Densidad" style={field} value={options.density} onChange={e => set("density", e.target.value)}>
                <option value="poca">Pocos árboles</option>
                <option value="media">Densidad media</option>
                <option value="densa">Denso</option>
            </select>
            <button style={{ ...button, borderColor: marking ? "var(--gold)" : "#4a3820" }}
                onClick={zone ? onClearZone : onMarkZone}>
                {zone ? `Zona ${zone.w}×${zone.h} · quitar` : marking ? "Arrastra en el mapa…" : "Marcar zona (opcional)"}
            </button>
            {[["edgesOnly", "Solo en los bordes"], ["debris", "Con tocones y troncos"], ["grass", "Cambiar piedra por hierba"]].map(([key, text]) => (
                <label key={key} style={check}>
                    <input type="checkbox" style={{ width: "auto", margin: 0 }} checked={options[key]} onChange={e => set(key, e.target.checked)} />
                    {text}
                </label>
            ))}
            <button style={{ ...button, background: "var(--gold)", color: "#1a1008", fontWeight: "bold" }}
                onClick={() => onGenerate(options)}>🌲 Generar</button>
            <button style={button} disabled={!canUndo} onClick={onUndo}>Deshacer</button>
            <button style={button} onClick={onClear}>{zone ? "Vaciar la zona" : "Quitar toda la decoración"}</button>

            {groups.map(group => (
                <div key={group}>
                    <div style={title}>{GROUP_NAMES[group] ?? group}</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                        {assetPack.assets.filter(a => a.group === group).map(asset => (
                            <button key={asset.id} title={asset.name} aria-label={asset.name} aria-pressed={selected === asset.id}
                                onClick={() => onSelect(asset.id)}
                                style={{ width: 44, height: 44, padding: 2, cursor: "pointer", background: "#4a7c3f", borderRadius: 4, border: `2px solid ${selected === asset.id ? "var(--gold)" : "#3a2e1a"}` }}>
                                <img src={asset.img} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", imageRendering: "pixelated", display: "block" }} />
                            </button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
