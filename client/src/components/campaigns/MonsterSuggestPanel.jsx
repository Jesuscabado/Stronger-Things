import { useState } from "react";
import { campaignsApi } from "../../api/campaigns.js";
import { monsterImage } from "../../utils/monsterImage.js";
import { DIFFICULTIES, DIFFICULTY_NAMES, rateEncounter } from "../../../../server/src/shared/encounterMath.js";
import { TONES } from "../../../../server/src/shared/encounterBuilder.js";
import { hasFeature } from "../../../../server/src/shared/features.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { ENVIRONMENTS } from "../../../../server/src/shared/monsterEnvironments.js";

const DIFFICULTY_COLORS = { trivial: "var(--ink-faded)", facil: "#3d7a3d", media: "#a07a1a", dificil: "#b5541c", mortal: "var(--blood-dark, #8b1a1a)" };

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
 * Sugiere monstruos del bestiario para un combate. Por defecto sin IA: filtra por entorno
 * y tono y cuadra los PX con la dificultad (reglas de la Guía del DM). Con descripción,
 * "Afinar con IA" pide a la IA que elija con más matiz.
 * Desde aquí se añaden a la campaña o se guardan como plantilla de encuentro.
 */
export default function MonsterSuggestPanel({ campaign, onChanged, onError, onFlash, DetailModal }) {
    const { user } = useAuth();
    const canAI = hasFeature(user, "ai-encounters");
    const defaults = partyDefaults(campaign);
    const [description, setDescription] = useState("");
    const [environment, setEnvironment] = useState("");
    const [tone,       setTone]       = useState("cualquiera");
    const [seed,       setSeed]       = useState(1);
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

    const ask = async (mode, nextSeed = seed) => {
        if (mode === "ai" && !description.trim()) return;
        setLoading(mode);
        setError("");
        try {
            const data = await campaignsApi.suggestMonsters(campaign._id, {
                mode, description: description.trim(), environment, tone, seed: nextSeed,
                partyLevel: level, partySize: size, difficulty
            });
            setSeed(nextSeed);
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
    const rating = result && rateEncounter(
        chosen.map(s => ({ challengeRating: s.monster.challengeRating, count: counts[s.monster._id] })),
        result.party.level, result.party.size
    );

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
                Elige entorno y tono y te propongo un encuentro de tu bestiario con los PX ajustados al grupo
                (reglas de la Guía del DM).{canAI && " Si además describes el combate, puedes afinarlo con IA."}
            </p>

            <form onSubmit={e => { e.preventDefault(); ask("rules", Math.floor(Math.random() * 1e9)); }} className="scroll-card" style={{ padding: "1rem", marginBottom: "1rem", background: "rgba(0,0,0,0.03)" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem", marginBottom: "0.75rem" }}>
                    <div>
                        <label style={lbl} htmlFor="suggest-environment">Entorno</label>
                        <select id="suggest-environment" value={environment} onChange={e => setEnvironment(e.target.value)} style={{ width: "100%" }}>
                            <option value="">Cualquiera</option>
                            {ENVIRONMENTS.map(env => <option key={env.id} value={env.id}>{env.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label style={lbl} htmlFor="suggest-tone">Tipo de enemigos</label>
                        <select id="suggest-tone" value={tone} onChange={e => setTone(e.target.value)} style={{ width: "100%" }}>
                            {TONES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                    </div>
                </div>

                {canAI && <>
                <label style={lbl} htmlFor="suggest-description">Descripción del combate <span style={{ fontWeight: 400, color: "var(--ink-faded)" }}>(opcional, para la IA)</span></label>
                <textarea id="suggest-description" rows={4} maxLength={1500} value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Un bosque oscuro y retorcido donde acechan varios enemigos siniestros; niebla espesa y árboles muertos…"
                    style={{ width: "100%", boxSizing: "border-box", resize: "vertical", marginBottom: "0.75rem" }} />
                </>}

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
                            {DIFFICULTIES.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                    </div>
                </div>

                <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
                    <button className="btn btn-primary" disabled={!!loading}>
                        {loading === "rules" ? "Buscando…" : "🎲 Sugerir"}
                    </button>
                    {result?.mode === "rules" && (
                        <button type="button" className="btn" disabled={!!loading} onClick={() => ask("rules", seed + 1)}>
                            🎲 Otra combinación
                        </button>
                    )}
                    {canAI && <button type="button" className="btn" disabled={!!loading || !description.trim()} onClick={() => ask("ai")}
                        title={description.trim() ? "La IA elige con la descripción, el entorno y el tono" : "Escribe una descripción para usar la IA"}>
                        {loading === "ai" ? "Pensando…" : "✨ Afinar con IA"}
                    </button>}
                    {loading === "ai" && <span style={{ ...hint, margin: 0 }}>Puede tardar unos segundos…</span>}
                </div>
                {error && <div className="alert" style={{ marginTop: "0.75rem" }} onClick={() => setError("")}>{error}</div>}
            </form>

            {result && (
                <div>
                    <h3 style={{ margin: "0 0 0.25rem", fontFamily: "var(--font-display)" }}>{result.encounterName}</h3>
                    {result.summary && <p style={{ margin: "0 0 0.5rem", color: "var(--ink-faded)" }}>{result.summary}</p>}
                    <p data-testid="encounter-rating" style={{ margin: "0 0 0.75rem", fontSize: "max(0.85rem, var(--fs-min))" }}>
                        Dificultad real:{" "}
                        <strong style={{ color: DIFFICULTY_COLORS[rating.difficulty] }}>{DIFFICULTY_NAMES[rating.difficulty]}</strong>
                        {" "}· {rating.count} monstruo{rating.count === 1 ? "" : "s"} · {rating.xp} PX ({rating.adjusted} ajustados)
                        <span style={{ color: "var(--ink-faded)" }}>
                            {" "}— umbrales: fácil {rating.thresholds.facil}, media {rating.thresholds.media}, difícil {rating.thresholds.dificil}, mortal {rating.thresholds.mortal}
                        </span>
                    </p>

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
                                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "center" }}>
                                        {monsterImage(s.monster) && (
                                            <img src={monsterImage(s.monster)} alt="" loading="lazy"
                                                style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 2, border: "1px solid var(--ink-faded)", flexShrink: 0 }} />
                                        )}
                                        <strong style={{ fontSize: "max(0.95rem, var(--fs-min))", flex: 1 }}>{s.monster.name}</strong>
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
