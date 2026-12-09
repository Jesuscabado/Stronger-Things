import { useState } from "react";
import { FOREST_TYPES } from "../../../../server/src/shared/mapProps.js";
import { availableScenes } from "../../../../server/src/shared/mapGen.js";

const GROUP_NAMES = {
    verde: "Árboles verdes", pino: "Pinos", nevado: "Árboles nevados", "otoño": "Árboles de otoño", pantano: "Árboles de pantano",
    frutales: "Frutales", flores: "Árboles en flor", palmeras: "Palmeras", quemado: "Árboles quemados", restos: "Tocones y troncos",
    ruinas: "Ruinas", "ruinas-oscuras": "Ruinas oscuras", tumbas: "Tumbas", huesos: "Huesos", "no-muertos": "No muertos",
    "arboles-muertos": "Árboles muertos", "restos-muertos": "Tocones muertos", espinos: "Espinos", plantas: "Plantas y flores",
    rocas: "Rocas", cristales: "Cristales", mazmorra: "Mazmorra", tesoro: "Tesoro", capilla: "Capilla", vallas: "Verjas",
    puertas: "Puertas", templo: "Templo"
};

// Pack de assets del que sale cada escenario
const SCENE_PREFIX = "escenario:";
const SCENE_PACKS = { bosque: "arboles" };
const packOfScene = (id) => SCENE_PACKS[id] ?? id;

const field = { width: "100%", background: "#2e1a0e", color: "#e8d5b7", border: "1px solid #4a3820", borderRadius: 4, padding: "0.25rem", fontSize: "0.72rem", boxSizing: "border-box", margin: 0 };
const button = { ...field, cursor: "pointer" };
const primary = { ...button, background: "var(--gold)", color: "#1a1008", fontWeight: "bold" };
const check = { display: "flex", gap: "0.35rem", alignItems: "flex-start", margin: 0, fontSize: "0.68rem", color: "#b8a07a", textTransform: "none", letterSpacing: "normal", cursor: "pointer" };
const title = { fontSize: "0.62rem", color: "#b8860b", textTransform: "uppercase", letterSpacing: "0.06em", margin: "0.5rem 0 0.1rem" };

/** Pestaña "Deco" del editor: escenarios, bosques y objetos sueltos. */
export default function DecorPanel({ assetPack, selected, onSelect, zone, marking, onMarkZone, onClearZone, onScene, onGenerate, onUndo, canUndo, onClear }) {
    const [options, setOptions] = useState({ type: "mixto", density: "media", edgesOnly: false, debris: true, grass: false });
    const [scene, setScene] = useState("");
    const [group, setGroup] = useState("");
    const set = (key, value) => setOptions(o => ({ ...o, [key]: value }));

    if (!assetPack.assets.length) {
        return (
            <p style={{ fontSize: "0.72rem", color: "#887755", lineHeight: 1.5, margin: 0 }}>
                {assetPack.loaded
                    ? "No hay assets importados. Ejecuta scripts/import-craftpix.js en la carpeta client."
                    : "Cargando assets…"}
            </p>
        );
    }

    const scenes = availableScenes(assetPack.assets);
    const types = FOREST_TYPES.filter(t => assetPack.assets.some(a => t.groups.includes(a.group)));
    const groups = [...new Set(assetPack.assets.map(a => a.group))]
        .sort((a, b) => (GROUP_NAMES[a] ?? a).localeCompare(GROUP_NAMES[b] ?? b, "es"));
    const shownScene = scene || scenes[0]?.id;
    // Además de por categoría, los objetos se pueden ver por escenario: todos los del pack que usa
    const scenePacks = scenes.filter(s => assetPack.assets.some(a => a.pack === packOfScene(s.id)));
    const shownGroup = group || (scenePacks[0] ? `${SCENE_PREFIX}${scenePacks[0].id}` : groups[0]);
    const shownAssets = shownGroup.startsWith(SCENE_PREFIX)
        ? assetPack.assets.filter(a => a.pack === packOfScene(shownGroup.slice(SCENE_PREFIX.length)))
        : assetPack.assets.filter(a => a.group === shownGroup);
    const chooseScene = (id) => {
        setScene(id);
        if (scenePacks.some(s => s.id === id)) setGroup(`${SCENE_PREFIX}${id}`);
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
            {scenes.length > 0 && (
                <>
                    <div style={{ ...title, marginTop: 0 }}>Escenario completo</div>
                    <select aria-label="Escenario" style={field} value={shownScene} onChange={e => chooseScene(e.target.value)}>
                        {scenes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <button style={primary} onClick={() => onScene(shownScene)}>🗺️ Crear escenario</button>
                </>
            )}

            <div style={title}>Objetos</div>
            <select aria-label="Categoría de objetos" style={field} value={shownGroup} onChange={e => setGroup(e.target.value)}>
                {scenePacks.length > 0 && (
                    <optgroup label="Por escenario">
                        {scenePacks.map(s => <option key={s.id} value={`${SCENE_PREFIX}${s.id}`}>{s.name} (todo)</option>)}
                    </optgroup>
                )}
                <optgroup label="Por categoría">
                    {groups.map(g => <option key={g} value={g}>{GROUP_NAMES[g] ?? g}</option>)}
                </optgroup>
            </select>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, maxHeight: 230, overflowY: "auto" }}>
                {shownAssets.map(asset => (
                    <button key={asset.id} title={asset.name} aria-label={asset.name} aria-pressed={selected === asset.id}
                        onClick={() => onSelect(asset.id)}
                        style={{ width: 44, height: 44, padding: 2, flexShrink: 0, cursor: "pointer", background: "#4a7c3f", borderRadius: 4, border: `2px solid ${selected === asset.id ? "var(--gold)" : "#3a2e1a"}` }}>
                        <img src={asset.img} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", imageRendering: "pixelated", display: "block" }} />
                    </button>
                ))}
            </div>

            <button style={button} disabled={!canUndo} onClick={onUndo}>Deshacer último cambio en bloque</button>

            {types.length > 0 && (
                <>
                    <div style={title}>Sembrar árboles</div>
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
                    <button style={primary} onClick={() => onGenerate(options)}>🌲 Sembrar</button>
                </>
            )}
            <button style={button} onClick={onClear}>{zone ? "Vaciar la zona" : "Quitar toda la decoración"}</button>
        </div>
    );
}
