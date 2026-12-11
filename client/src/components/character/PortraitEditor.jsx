import { useEffect, useMemo, useRef, useState } from "react";
import { charactersApi } from "../../api/characters.js";
import { translateClass, translateRace } from "../../utils/dndLabels.js";
import { REGIONS, SWATCHES, recolor } from "../../utils/portraitColor.js";
import { PORTRAITS, loadPortrait, portraitUrl, rankPortraits } from "../../utils/portraits.js";

const OUT_SIZE = 512;
const READY = PORTRAITS.filter(p => p.regions.length);

const label = (p) => `${translateRace(p.race)} ${translateClass(p.charClass).toLowerCase()}${p.gender === "f" ? " (mujer)" : " (hombre)"}`;

/**
 * Editor de retrato: el jugador elige un retrato de la colección (primero los de su raza
 * y clase), cambia los colores de piel, pelo, ojos… y lo guarda como avatar.
 */
export default function PortraitEditor({ character, onClose, onSaved }) {
    const ranked = useMemo(() => rankPortraits(character, READY), [character]);
    const [onlyMine, setOnlyMine] = useState(() => ranked.some(p => p.race === character.race));
    const shown = onlyMine ? ranked.filter(p => p.race === character.race) : ranked;
    const saved = character.portrait?.id && READY.some(p => p.id === character.portrait.id) ? character.portrait : null;

    const [id, setId] = useState(saved?.id ?? ranked[0]?.id ?? "");
    const [colors, setColors] = useState(saved?.colors ?? {});
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const canvasRef = useRef(null);
    const entry = READY.find(p => p.id === id);

    useEffect(() => {
        if (!id) return;
        let alive = true;
        setData(null);
        loadPortrait(id).then(d => { if (alive) setData(d); });
        return () => { alive = false; };
    }, [id]);

    // Pinta el retrato recoloreado a OUT_SIZE píxeles (sin suavizado, para que siga siendo pixel art)
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !data) return;
        const small = document.createElement("canvas");
        small.width = data.width; small.height = data.height;
        small.getContext("2d").putImageData(new ImageData(recolor(data.rgba, data.mask, colors), data.width, data.height), 0, 0);
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, OUT_SIZE, OUT_SIZE);
        ctx.drawImage(small, 0, 0, OUT_SIZE, OUT_SIZE);
    }, [data, colors]);

    const choose = (pid) => {
        setId(pid);
        // Conserva los colores elegidos de las zonas que también tenga el nuevo retrato
        const regions = READY.find(p => p.id === pid)?.regions ?? [];
        setColors(c => Object.fromEntries(Object.entries(c).filter(([k]) => regions.includes(REGIONS.find(r => r.key === k)?.id))));
    };

    const setColor = (key, hex) => setColors(c => {
        const next = { ...c };
        if (hex) next[key] = hex; else delete next[key];
        return next;
    });

    const save = async () => {
        setBusy(true);
        setError("");
        try {
            const blob = await new Promise(res => canvasRef.current.toBlob(res, "image/png"));
            await charactersApi.uploadAvatar(character._id, new File([blob], `retrato-${id}.png`, { type: "image/png" }));
            const updated = await charactersApi.update(character._id, { portrait: { id, colors } });
            onSaved(updated);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    if (!READY.length) {
        return (
            <div className="modal-overlay" onClick={onClose}>
                <div className="modal-content" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
                    <button className="modal-close" onClick={onClose}>×</button>
                    <h2>🎨 Crear retrato</h2>
                    <p>Todavía no hay retratos preparados.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content portrait-editor" onClick={e => e.stopPropagation()}>
                <button className="modal-close" onClick={onClose} aria-label="Cerrar">×</button>
                <h2 style={{ marginTop: 0 }}>🎨 Crear retrato</h2>

                <div className="portrait-editor__body">
                    <div className="portrait-editor__preview">
                        <canvas ref={canvasRef} width={OUT_SIZE} height={OUT_SIZE} aria-label="Vista previa del retrato" />
                        {!data && <span className="portrait-editor__loading">Cargando…</span>}
                        {entry && <p className="portrait-editor__caption">{label(entry)}</p>}
                    </div>

                    <div className="portrait-editor__controls">
                        {REGIONS.filter(r => entry?.regions.includes(r.id)).map(r => (
                            <div key={r.key} className="portrait-editor__region">
                                <div className="portrait-editor__region-head">
                                    <strong>{r.name}</strong>
                                    <input type="color" value={colors[r.key] ?? "#808080"} aria-label={`Color de ${r.name.toLowerCase()}`}
                                        onChange={e => setColor(r.key, e.target.value)} />
                                    {colors[r.key] && <button type="button" className="btn btn-small" onClick={() => setColor(r.key, null)}>Original</button>}
                                </div>
                                <div className="portrait-editor__swatches">
                                    {SWATCHES[r.key].map(hex => (
                                        <button key={hex} type="button" title={hex} aria-label={`${r.name} ${hex}`}
                                            className={`portrait-editor__swatch${colors[r.key] === hex ? " is-on" : ""}`}
                                            style={{ background: hex }} onClick={() => setColor(r.key, hex)} />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="portrait-editor__gallery-head">
                    <strong>Retratos</strong>
                    <label style={{ display: "flex", gap: "0.35rem", alignItems: "center", fontWeight: "normal" }}>
                        <input type="checkbox" checked={onlyMine} onChange={e => setOnlyMine(e.target.checked)} />
                        Solo de raza {translateRace(character.race).toLowerCase()}
                    </label>
                </div>
                <div className="portrait-editor__gallery">
                    {shown.length === 0 && <p style={{ color: "var(--ink-faded)" }}>Aún no hay retratos de tu raza; desmarca la casilla para ver todos.</p>}
                    {shown.map(p => (
                        <button key={p.id} type="button" title={label(p)} aria-pressed={p.id === id}
                            className={`portrait-editor__thumb${p.id === id ? " is-on" : ""}`} onClick={() => choose(p.id)}>
                            <img src={portraitUrl(p.id)} alt={label(p)} loading="lazy" />
                        </button>
                    ))}
                </div>

                {error && <div className="alert" style={{ marginTop: "0.8rem" }}>{error}</div>}
                <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", flexWrap: "wrap", marginTop: "1rem" }}>
                    <button type="button" className="btn" onClick={onClose}>Cancelar</button>
                    <button type="button" className="btn btn-primary" disabled={busy || !data} onClick={save}>
                        {busy ? "Guardando…" : "Usar como retrato"}
                    </button>
                </div>
            </div>
        </div>
    );
}
