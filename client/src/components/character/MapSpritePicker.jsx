import { useState } from "react";
import { useAssetPack } from "../../hooks/useAssetPack.js";
import { TOKEN_IMAGES } from "../../utils/tileCatalog.js";

// los cofres vienen como fichas, pero no son figuras de personaje
const NOT_FIGURES = new Set(["mazmorra/cofre", "mazmorra/tesoro"]);

const thumb = { width: 56, height: 56, objectFit: "contain", imageRendering: "pixelated" };
const option = (selected) => ({
    width: 72, height: 72, padding: 4, cursor: "pointer", borderRadius: 6,
    display: "flex", alignItems: "center", justifyContent: "center", background: "#7cae55",
    border: `3px solid ${selected ? "var(--gold)" : "transparent"}`
});

/** El jugador elige con qué figura sale su personaje en los mapas. */
export default function MapSpritePicker({ value, onChange }) {
    const [open, setOpen] = useState(false);
    const { tokens } = useAssetPack({ preload: false });
    const figures = [...tokens.filter(t => !NOT_FIGURES.has(t.id)), ...TOKEN_IMAGES];

    const choose = (img) => {
        setOpen(false);
        if (img !== (value || "")) onChange(img);
    };

    return (
        <div style={{ marginTop: "0.6rem" }}>
            {value && <img src={value} alt="Figura en el mapa" style={{ ...thumb, display: "block", margin: "0 auto 0.3rem" }} />}
            <button type="button" className="btn btn-small" onClick={() => setOpen(true)}>Figura en el mapa</button>
            {open && (
                <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 450, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
                    <div role="dialog" aria-label="Figura en el mapa" onClick={e => e.stopPropagation()} className="scroll-card"
                        style={{ width: "100%", maxWidth: 560, maxHeight: "100%", overflowY: "auto", textAlign: "left" }}>
                        <h3 style={{ marginTop: 0 }}>Figura en el mapa</h3>
                        <p style={{ fontSize: "max(0.85rem, var(--fs-min))" }}>Así se verá tu personaje en las partidas. En automático se usa tu avatar o, si no tienes, el icono de tu clase.</p>
                        <button type="button" className={`btn btn-small${value ? "" : " btn-primary"}`} onClick={() => choose("")}>Automático</button>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "0.8rem 0" }}>
                            {figures.map(f => (
                                <button key={f.id} type="button" title={f.name} aria-label={f.name} aria-pressed={value === f.img}
                                    style={option(value === f.img)} onClick={() => choose(f.img)}>
                                    <img src={f.img} alt="" loading="lazy" style={thumb} />
                                </button>
                            ))}
                        </div>
                        <button type="button" className="btn btn-small" onClick={() => setOpen(false)}>Cerrar</button>
                    </div>
                </div>
            )}
        </div>
    );
}
