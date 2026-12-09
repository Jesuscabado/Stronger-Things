/**
 * Pestaña "Tokens" del editor: "Nuevo" pone un token en blanco y "Creados"
 * coloca copias de los tokens guardados, comunes a todos los mapas.
 */
const KIND_LABEL = { monster: "Monstruo", npc: "NPC", object: "Objeto" };

const sub = (active) => ({
    flex: 1, padding: "0.3rem 0", fontSize: "max(0.62rem, 11px)", textTransform: "uppercase", borderRadius: 0,
    background: active ? "#3a2e1a" : "transparent", color: active ? "#f2d27a" : "#887755",
    border: "1px solid #3a2e1a", cursor: "pointer", fontFamily: "var(--font-body)"
});

function Thumb({ template }) {
    const box = { width: 32, height: 32, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" };
    if (template.tokenImg) {
        return <div style={box}><img src={template.tokenImg} alt="" style={{ maxWidth: 32, maxHeight: 32, imageRendering: "pixelated" }} /></div>;
    }
    return <div style={box}><span style={{ width: 22, height: 22, borderRadius: "50%", background: template.color, border: "2px solid #1a1008" }} /></div>;
}

export default function SavedTokensPanel({ mode, onMode, templates, selectedId, onSelect, onDelete, canDelete, error }) {
    const hint = { fontSize: "max(0.72rem, 12px)", color: "#887755", lineHeight: 1.5, margin: "0.5rem 0 0" };
    return (
        <div>
            <div style={{ display: "flex", marginBottom: "0.5rem" }}>
                <button type="button" style={sub(mode === "new")} onClick={() => onMode("new")}>Nuevo</button>
                <button type="button" style={sub(mode === "saved")} onClick={() => onMode("saved")}>
                    Creados{templates.length ? ` (${templates.length})` : ""}
                </button>
            </div>

            {mode === "new" ? (
                <p style={hint}>
                    Haz clic en el mapa para añadir un token.<br /><br />
                    Clic derecho sobre un token para editarlo. Con <b>Guardar en Creados</b> queda
                    disponible en todos los mapas.
                </p>
            ) : (
                <>
                    {error && <p style={{ ...hint, color: "#e07a70" }}>{error}</p>}
                    {!error && templates.length === 0 && (
                        <p style={hint}>Aún no hay tokens guardados. Edita un token con clic derecho y pulsa <b>Guardar en Creados</b>.</p>
                    )}
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {templates.map(t => {
                            const active = t._id === selectedId;
                            return (
                                <div key={t._id} role="button" tabIndex={0}
                                    onClick={() => onSelect(active ? null : t._id)}
                                    onKeyDown={e => { if (e.key === "Enter") onSelect(active ? null : t._id); }}
                                    title={`${t.name} · guardado por ${t.createdBy?.username ?? "?"}`}
                                    style={{
                                        display: "flex", alignItems: "center", gap: 6, padding: 3, cursor: "pointer",
                                        border: `2px solid ${active ? "var(--gold)" : "#3a2e1a"}`, borderRadius: 4,
                                        background: active ? "#2e2414" : "#0e0e0e"
                                    }}>
                                    <Thumb template={t} />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: "max(0.75rem, 12px)", color: "#e8d5b7", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</div>
                                        <div style={{ fontSize: "max(0.62rem, 10px)", color: "#887755" }}>
                                            {KIND_LABEL[t.kind]}{t.hp?.max ? ` · ${t.hp.max} PG` : ""}{t.monster?.name ? ` · ${t.monster.name}` : ""}
                                        </div>
                                    </div>
                                    {canDelete(t) && (
                                        <button type="button" title="Borrar de Creados"
                                            onClick={e => { e.stopPropagation(); onDelete(t); }}
                                            style={{ background: "none", border: "none", color: "#a86a5a", cursor: "pointer", padding: "0 4px", fontSize: "0.9rem" }}>
                                            ✕
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    {templates.length > 0 && (
                        <p style={hint}>{selectedId ? "Haz clic en el mapa para colocar una copia." : "Elige un token y haz clic en el mapa para colocarlo."}</p>
                    )}
                </>
            )}
        </div>
    );
}
