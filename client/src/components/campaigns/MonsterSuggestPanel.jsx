import { useState } from "react";
import { campaignsApi } from "../../api/campaigns.js";

const DIFFICULTIES = [
    ["facil",   "Fácil"],
    ["media",   "Media"],
    ["dificil", "Difícil"],
    ["mortal",  "Mortal"]
];

const lbl  = { display: "block", marginBottom: "0.25rem", fontWeight: 600, fontSize: "max(0.85rem, var(--fs-min))" };
const hint = { fontSize: "max(0.8rem, var(--fs-min))", color: "var(--ink-faded)", margin: "0.2rem 0 0.75rem" };

// Nivel medio y tamaño del grupo a partir de los aventureros de la campaña
const partyDefaults = (campaign) => {
    const levels = (campaign.participants ?? []).map(p => p.character?.level).filter(Number.isFinite);
    return {
        level: levels.length ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) : 1,
        size:  campaign.participants?.length || 4
    };
};

/**
 * El DM describe el lugar y los enemigos y la IA propone monstruos del bestiario.
 * Desde aquí se añaden a la campaña o se guardan como plantilla de encuentro.
 */
export default function MonsterSuggestPanel({ campaign, onChanged, onError, onFlash, DetailModal }) {
    const defaults = partyDefaults(campaign);
    const [description, setDescription] = useState("");
    const [level,      setLevel]      = useState(defaults.level);
    const [size,       setSize]       = useState(defaults.size);
    const [difficulty, setDifficulty] = useState("media");
    const [loading,    setLoading]    = useState(false);
    const [error,      setError]      = useState("");
    const [result,     setResult]     = useState(null);
    const [counts,     setCounts]     = useState({});
    const [viewing,    setViewing]    = useState(null);
    const [busy,       setBusy]       = useState(false);

    const inPool = new Set((campaign.monsters ?? []).map(m => (m._id ?? m).toString()));

    const ask = async (e) => {
        e.preventDefault();
        if (!description.trim()) return;
        setLoading(true);
        setError("");
        try {
            const data = await campaignsApi.suggestMonsters(campaign._id, {
                description: description.trim(), partyLevel: level, partySize: size, difficulty
            });
            setResult(data);
            // Empieza con el encuentro recomendado; las alternativas, a 0
            setCounts(Object.fromEntries(data.suggestions.map(s => [s.monster._id, s.inEncounter ? s.count : 0])));
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const chosen = result?.suggestions.filter(s => (counts[s.monster._id] ?? 0) > 0) ?? [];

    const addToCampaign = async (ids) => {
        const pending = ids.filter(id => !inPool.has(id.toString()));
        if (!pending.length) return onFlash("Ya están todos en la campaña");
        setBusy(true);
        try {
            for (const id of pending) await campaignsApi.addMonster(campaign._id, id);
            onFlash(pending.length === 1 ? "Monstruo añadido a la campaña" : `${pending.length} monstruos añadidos a la campaña`);
            onChanged();
        } catch (err) { onError(err.message); }
        finally { setBusy(false); }
    };

    const saveTemplate = async () => {
        const name = prompt("Nombre de la plantilla de encuentro", result.encounterName);
        if (!name?.trim()) return;
        const monsterIds = chosen.flatMap(s => Array(counts[s.monster._id]).fill(s.monster._id));
        setBusy(true);
        try {
            await campaignsApi.addEncounterTemplate(campaign._id, { name: name.trim(), monsterIds });
            onFlash("Plantilla creada — la tienes en la pestaña Plantillas");
            onChanged();
        } catch (err) { onError(err.message); }
        finally { setBusy(false); }
    };

    return (
        <div>
            <p style={hint}>
                Describe el lugar, el ambiente y qué tipo de enemigos imaginas. La IA propone monstruos de tu
                bestiario ajustados al grupo y a la dificultad.
            </p>

            <form onSubmit={ask} className="scroll-card" style={{ padding: "1rem", marginBottom: "1rem", background: "rgba(0,0,0,0.03)" }}>
                <label style={lbl} htmlFor="suggest-description">Descripción del combate</label>
                <textarea id="suggest-description" rows={4} maxLength={1500} value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Un bosque oscuro y retorcido donde acechan varios enemigos siniestros; niebla espesa y árboles muertos…"
                    style={{ width: "100%", boxSizing: "border-box", resize: "vertical", marginBottom: "0.75rem" }} />

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "0.75rem", marginBottom: "0.85rem" }}>
                    <div>
                        <label style={lbl} htmlFor="suggest-level">Nivel del grupo</label>
                        <input id="suggest-level" type="number" min={1} max={20} value={level}
                            onChange={e => setLevel(e.target.value)} style={{ width: "100%", boxSizing: "border-box" }} />
                    </div>
                    <div>
                        <label style={lbl} htmlFor="suggest-size">Aventureros</label>
                        <input id="suggest-size" type="number" min={1} max={10} value={size}
                            onChange={e => setSize(e.target.value)} style={{ width: "100%", boxSizing: "border-box" }} />
                    </div>
                    <div>
                        <label style={lbl} htmlFor="suggest-difficulty">Dificultad</label>
                        <select id="suggest-difficulty" value={difficulty} onChange={e => setDifficulty(e.target.value)} style={{ width: "100%" }}>
                            {DIFFICULTIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                        </select>
                    </div>
                </div>

                <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
                    <button className="btn btn-primary" disabled={loading || !description.trim()}>
                        {loading ? "Buscando monstruos…" : "✨ Sugerir monstruos"}
                    </button>
                    {loading && <span style={{ ...hint, margin: 0 }}>Puede tardar unos segundos…</span>}
                </div>
                {error && <div className="alert" style={{ marginTop: "0.75rem" }} onClick={() => setError("")}>{error}</div>}
            </form>

            {result && (
                <div>
                    <h3 style={{ margin: "0 0 0.25rem", fontFamily: "var(--font-display)" }}>{result.encounterName}</h3>
                    {result.summary && <p style={{ margin: "0 0 0.75rem", color: "var(--ink-faded)" }}>{result.summary}</p>}

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: "0.6rem", marginBottom: "0.9rem" }}>
                        {result.suggestions.map(s => {
                            const id = s.monster._id;
                            const count = counts[id] ?? 0;
                            return (
                                <div key={id} style={{
                                    background: "var(--parchment)", border: "1px solid var(--parchment-shadow)",
                                    borderLeft: "3px solid var(--gold)", borderRadius: 4, padding: "0.65rem 0.85rem",
                                    opacity: count ? 1 : 0.7, display: "flex", flexDirection: "column", gap: "0.35rem"
                                }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "baseline" }}>
                                        <strong style={{ fontSize: "max(0.95rem, var(--fs-min))" }}>{s.monster.name}</strong>
                                        <span style={{ fontSize: "max(0.75rem, var(--fs-min))", color: "var(--ink-faded)", whiteSpace: "nowrap" }}>VD {s.monster.challengeRating}</span>
                                    </div>
                                    <div style={{ fontSize: "max(0.75rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                                        {s.monster.type} · {s.monster.size}{s.role ? ` · ${s.role}` : ""}
                                    </div>
                                    <div style={{ fontSize: "max(0.72rem, var(--fs-min))", fontWeight: 700, color: s.inEncounter ? "var(--gold)" : "var(--ink-faded)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                                        {s.inEncounter ? `En el encuentro · ${s.count} sugerido${s.count === 1 ? "" : "s"}` : `Alternativa · ${s.count} si lo usas`}
                                    </div>
                                    <p style={{ margin: 0, fontSize: "max(0.82rem, var(--fs-min))" }}>{s.reason}</p>
                                    <div style={{ display: "flex", gap: "0.35rem", alignItems: "center", flexWrap: "wrap", marginTop: "auto" }}>
                                        <label style={{ display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "max(0.8rem, var(--fs-min))", margin: 0 }}>
                                            Cantidad
                                            <input type="number" min={0} max={20} value={count} aria-label={`Cantidad de ${s.monster.name}`}
                                                onChange={e => setCounts(c => ({ ...c, [id]: Math.max(0, Math.min(20, Number(e.target.value) || 0)) }))}
                                                style={{ width: 56 }} />
                                        </label>
                                        <button type="button" className="btn btn-small" onClick={() => setViewing(id)}>Ver ficha</button>
                                        <button type="button" className="btn btn-small" disabled={busy || inPool.has(id.toString())}
                                            onClick={() => addToCampaign([id])}>
                                            {inPool.has(id.toString()) ? "✓ En la campaña" : "+ Campaña"}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                        <button type="button" className="btn btn-primary btn-small" disabled={busy || !chosen.length} onClick={saveTemplate}>
                            🗒️ Guardar como plantilla de encuentro
                        </button>
                        <button type="button" className="btn btn-small" disabled={busy || !chosen.length}
                            onClick={() => addToCampaign(chosen.map(s => s.monster._id))}>
                            + Añadir todos a la campaña
                        </button>
                        <span style={{ ...hint, margin: 0 }}>
                            Grupo: {result.party.size} de nivel {result.party.level} · la plantilla guarda los que tengan cantidad; sube la de una alternativa para incluirla.
                        </span>
                    </div>
                </div>
            )}

            {viewing && DetailModal && <DetailModal monsterId={viewing} onClose={() => setViewing(null)} />}
        </div>
    );
}
