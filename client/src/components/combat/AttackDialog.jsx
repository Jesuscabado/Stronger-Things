import { useEffect, useState } from "react";

const CUSTOM = "custom";

const field = { width: "100%", background: "#2e1a0e", color: "#e8d5b7", border: "1px solid #4a3820", borderRadius: 4, padding: "0.4rem", fontSize: "0.85rem", boxSizing: "border-box" };
const label = { display: "block", fontSize: "0.72rem", color: "#b8a07a", marginBottom: "0.2rem" };

const describe = (a) => `${a.name} (${a.bonus >= 0 ? "+" : ""}${a.bonus}${a.damage ? `, ${a.damage}` : ""})`;

/** Formulario de ataque: arma o acción, objetivo y quién tira los dados. */
export default function AttackDialog({ attacker, targets, options, onSubmit, onClose }) {
    const [attackId, setAttackId] = useState("");
    const [targetId, setTargetId] = useState("");
    const [mode,     setMode]     = useState("app");
    const [advantage, setAdvantage] = useState("normal");
    const [d20,      setD20]      = useState("");
    const [damage,   setDamage]   = useState("");
    const [custom,   setCustom]   = useState({ name: "", bonus: "0", damage: "" });

    useEffect(() => {
        if (options && !attackId) setAttackId(options[0]?.id ?? CUSTOM);
    }, [options]);

    const isCustom = attackId === CUSTOM;
    const chosen = options?.find(a => a.id === attackId);
    const natural = Number(d20);
    const ready = Boolean(attackId && targetId) &&
        (mode === "app" || (Number.isInteger(natural) && natural >= 1 && natural <= 20));

    const submit = (e) => {
        e.preventDefault();
        if (!ready) return;
        onSubmit({
            tokenId: attacker.tokenId,
            targetId,
            ...(isCustom ? { custom: { ...custom, bonus: Number(custom.bonus) } } : { attackId }),
            roll: mode === "app"
                ? { mode, advantage }
                : { mode, d20: natural, damageTotal: Number(damage || 0) }
        });
        onClose();
    };

    return (
        <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 450, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
            <form onSubmit={submit} onClick={e => e.stopPropagation()} role="dialog" aria-label="Atacar"
                style={{ width: "100%", maxWidth: 380, maxHeight: "100%", overflowY: "auto", background: "#221a0e", border: "2px solid #b8860b", borderRadius: 6, padding: "1rem", color: "#e8d5b7", display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                <strong style={{ fontFamily: "Cinzel, serif" }}>⚔️ Ataca {attacker.name}</strong>

                <div>
                    <label style={label} htmlFor="atk-attack">Ataque</label>
                    <select id="atk-attack" value={attackId} onChange={e => setAttackId(e.target.value)} style={field} disabled={!options}>
                        {!options && <option value="">Cargando…</option>}
                        {options?.map(a => <option key={a.id} value={a.id}>{describe(a)}</option>)}
                        {options && <option value={CUSTOM}>Otro ataque (a mano)</option>}
                    </select>
                </div>

                {isCustom && (
                    <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1.3fr", gap: "0.4rem" }}>
                        <div><label style={label} htmlFor="atk-name">Nombre</label>
                            <input id="atk-name" style={field} value={custom.name} onChange={e => setCustom(c => ({ ...c, name: e.target.value }))} /></div>
                        <div><label style={label} htmlFor="atk-bonus">Bono</label>
                            <input id="atk-bonus" type="number" style={field} value={custom.bonus} onChange={e => setCustom(c => ({ ...c, bonus: e.target.value }))} /></div>
                        <div><label style={label} htmlFor="atk-dmg">Daño</label>
                            <input id="atk-dmg" style={field} placeholder="1d8+3" value={custom.damage} onChange={e => setCustom(c => ({ ...c, damage: e.target.value }))} /></div>
                    </div>
                )}

                <div>
                    <label style={label} htmlFor="atk-target">Objetivo</label>
                    <select id="atk-target" value={targetId} onChange={e => setTargetId(e.target.value)} style={field}>
                        <option value="">Elige objetivo…</option>
                        {targets.map(t => <option key={t.tokenId} value={t.tokenId}>{t.name}</option>)}
                    </select>
                </div>

                <fieldset style={{ border: "none", padding: 0, margin: 0, display: "flex", gap: "1rem", fontSize: "0.82rem" }}>
                    {[["app", "Tira la aplicación"], ["manual", "Dados físicos"]].map(([value, text]) => (
                        <label key={value} style={{ display: "flex", alignItems: "center", gap: "0.35rem", cursor: "pointer", margin: 0, color: "#e8d5b7", textTransform: "none", letterSpacing: "normal", fontSize: "0.85rem" }}>
                            <input type="radio" name="atk-mode" style={{ width: "auto", margin: 0 }} checked={mode === value} onChange={() => setMode(value)} />
                            {text}
                        </label>
                    ))}
                </fieldset>

                {mode === "app" ? (
                    <div>
                        <label style={label} htmlFor="atk-adv">Tirada</label>
                        <select id="atk-adv" value={advantage} onChange={e => setAdvantage(e.target.value)} style={field}>
                            <option value="normal">Normal</option>
                            <option value="adv">Con ventaja</option>
                            <option value="dis">Con desventaja</option>
                        </select>
                    </div>
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.4rem" }}>
                        <div><label style={label} htmlFor="atk-d20">d20 sin sumar el bono</label>
                            <input id="atk-d20" type="number" min="1" max="20" style={field} value={d20} onChange={e => setD20(e.target.value)} /></div>
                        <div><label style={label} htmlFor="atk-total">Daño total, si aciertas</label>
                            <input id="atk-total" type="number" min="0" style={field} value={damage} onChange={e => setDamage(e.target.value)} /></div>
                        <p style={{ gridColumn: "1 / -1", margin: 0, fontSize: "0.72rem", color: "#b8a07a" }}>
                            {chosen?.damage ? `Dados de daño: ${chosen.damage}. ` : ""}Con un 20 natural, tira los dados de daño dos veces.
                        </p>
                    </div>
                )}

                <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                    <button type="button" className="btn btn-small" onClick={onClose}>Cancelar</button>
                    <button type="submit" className="btn btn-small btn-primary" disabled={!ready}>Atacar</button>
                </div>
            </form>
        </div>
    );
}
