import { useState } from "react";
import AttackDialog from "./AttackDialog.jsx";
import AttackLog from "./AttackLog.jsx";
import { CONDITIONS } from "../../utils/conditions.js";

// ── Colores de tema ──────────────────────────────────────────────────────────

const S = {
    panel: {
        background: "#221a0e",
        borderLeft: "3px solid #b8860b",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
        fontFamily: "'Cinzel', serif",
        color: "#e8d5b7",
        fontSize: "0.8rem",
        minWidth: 220,
        maxWidth: 260,
        flexShrink: 0,
    },
    header: {
        padding: "0.5rem 0.75rem",
        borderBottom: "1px solid #3a2e1a",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.4rem",
        flexShrink: 0,
    },
    body: { flex: 1, overflowY: "auto", overflowX: "hidden" },
    entry: (active, isDead) => ({
        padding: "0.45rem 0.6rem",
        borderBottom: "1px solid #2a2010",
        background: active ? "rgba(255,215,0,0.12)" : isDead ? "rgba(139,0,0,0.15)" : "transparent",
        borderLeft: active ? "3px solid #ffd700" : "3px solid transparent",
        transition: "background 0.2s",
    }),
    badge: (color) => ({
        fontSize: "0.6rem", padding: "0.1rem 0.3rem",
        borderRadius: 3, border: `1px solid ${color}`,
        color, background: `${color}22`,
    }),
};

// ── Componente principal ─────────────────────────────────────────────────────

export default function InitiativeTracker({ combat, tokens, isDM, myCharId, socketCombat, attackOptions, onClearAttackOptions }) {
    const [attackerId,   setAttackerId]   = useState(null);
    const [setupOpen,    setSetupOpen]    = useState(false);
    const [expandedId,   setExpandedId]   = useState(null);
    const [rollValues,   setRollValues]   = useState({}); // tokenId → initiative input

    if (!combat) return null;

    const currentEntry = combat.active ? combat.entries[combat.currentIndex] : null;

    // ── Setup: iniciar combate ──────────────────────────────────────────────
    const fighters = tokens.filter(t => ["pc", "monster", "npc"].includes(t.kind));

    // La iniciativa se tira una sola vez al abrir el panel: lo que se ve es lo que se envía
    const toggleSetup = () => {
        if (!setupOpen) {
            setRollValues(Object.fromEntries(fighters.map(t => {
                const dex = t.character?.abilityScores?.dexterity ?? t.monster?.abilityScores?.dexterity ?? 10;
                return [t.id, Math.ceil(Math.random() * 20) + Math.floor((dex - 10) / 2)];
            })));
        }
        setSetupOpen(o => !o);
    };

    // HP, CA y velocidad los pone el servidor a partir de las fichas guardadas
    const handleStart = () => {
        socketCombat.start(fighters.map(t => {
            const value = rollValues[t.id];
            return { tokenId: t.id, initiative: value === "" || value === undefined ? undefined : Number(value) };
        }));
        setSetupOpen(false);
        setRollValues({});
    };

    const openAttack = (tokenId) => {
        onClearAttackOptions();
        socketCombat.attackOptions(tokenId);
        setAttackerId(tokenId);
    };
    const attacker = combat.active ? combat.entries.find(e => e.tokenId === attackerId) : null;

    const isMine = (entry) => Boolean(myCharId) && entry?.characterId === myCharId;

    return (
        <div style={S.panel}>
            {/* ── Cabecera ── */}
            <div style={S.header}>
                <span style={{ fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.08em", color: "#b8860b" }}>
                    ⚔️ {combat.active ? `Ronda ${combat.round}` : "Iniciativa"}
                </span>
                {isDM && (
                    <div style={{ display: "flex", gap: "0.3rem" }}>
                        {!combat.active && (
                            <button className="btn btn-small"
                                style={{ fontSize: "0.65rem", padding: "0.2rem 0.5rem", background: "#1a3a1a", color: "#88cc88", borderColor: "#2a6a2a" }}
                                onClick={toggleSetup}>
                                {setupOpen ? "▲" : "▸ Iniciar"}
                            </button>
                        )}
                        {combat.active && (
                            <>
                                <button className="btn btn-small"
                                    style={{ fontSize: "0.65rem", padding: "0.2rem 0.4rem" }}
                                    onClick={() => socketCombat.prev()}>◀</button>
                                <button className="btn btn-small"
                                    style={{ fontSize: "0.65rem", padding: "0.2rem 0.4rem", background: "#1a3a6e", color: "#88aaff", borderColor: "#2a4aaa" }}
                                    onClick={() => socketCombat.next()}>▶ Sig.</button>
                                <button className="btn btn-small"
                                    style={{ fontSize: "0.65rem", padding: "0.2rem 0.4rem", background: "#3a0000", color: "#ff8888", borderColor: "#6a0000" }}
                                    onClick={() => { if (confirm("¿Terminar el combate?")) socketCombat.end(); }}>■</button>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* ── Panel de setup (DM) ── */}
            {setupOpen && isDM && (
                <div style={{ padding: "0.5rem 0.6rem", borderBottom: "1px solid #3a2e1a", background: "#1a1208" }}>
                    <p style={{ fontSize: "0.68rem", color: "#887755", marginBottom: "0.4rem" }}>
                        Ajusta iniciativas (ya incluyen bono DEX):
                    </p>
                    {fighters.map(t => (
                        <div key={t.id} style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.3rem" }}>
                            <span style={{ flex: 1, fontSize: "0.72rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</span>
                            <input type="number"
                                value={rollValues[t.id] ?? ""}
                                onChange={e => setRollValues(p => ({ ...p, [t.id]: e.target.value }))}
                                style={{ width: 44, fontSize: "0.72rem", textAlign: "center", background: "#2e1a0e", color: "#e8d5b7", border: "1px solid #4a3820", borderRadius: 3, padding: "0.15rem" }} />
                        </div>
                    ))}
                    <button className="btn btn-primary"
                        style={{ width: "100%", marginTop: "0.4rem", fontSize: "0.72rem", padding: "0.35rem" }}
                        onClick={handleStart}>
                        ⚔️ ¡Comenzar combate!
                    </button>
                </div>
            )}

            {/* ── Lista de combatientes ── */}
            <div style={S.body}>
                {!combat.active && !setupOpen && (
                    <p style={{ padding: "0.75rem", color: "#887755", fontSize: "0.72rem", textAlign: "center" }}>
                        {isDM ? "Pulsa ▸ Iniciar para comenzar" : "Esperando al DM..."}
                    </p>
                )}

                {combat.active && combat.entries.map((entry, idx) => {
                    const isActive   = idx === combat.currentIndex;
                    const isDead     = entry.hp.current <= 0;
                    const isMe       = isMine(entry);
                    const canHp      = isDM || isMe;
                    const isExpanded = expandedId === entry.tokenId;
                    const hpPct      = entry.hp.max > 0 ? Math.max(0, entry.hp.current / entry.hp.max) : 0;
                    const hpColor    = hpPct > 0.5 ? "#88cc88" : hpPct > 0.25 ? "#ffcc44" : "#ff6666";

                    return (
                        <div key={entry.tokenId}>
                            <div style={S.entry(isActive, isDead)}
                                onClick={() => setExpandedId(isExpanded ? null : entry.tokenId)}
                            >
                                {/* Fila principal */}
                                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                                    <span style={{ color: "#b8860b", minWidth: 22, fontSize: "0.72rem" }}>
                                        {entry.initiative}
                                    </span>
                                    <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: isActive ? 700 : 400, color: isDead ? "#ff6666" : isMe ? "#ffd700" : "#e8d5b7" }}>
                                        {isActive && "▶ "}{entry.name}{isMe && " (tú)"}
                                    </span>
                                    <span style={{ fontSize: "0.68rem", color: hpColor, fontFamily: "monospace" }}>
                                        {entry.hp.current}/{entry.hp.max}
                                    </span>
                                </div>

                                {/* Barra de HP */}
                                <div style={{ height: 3, background: "#1a1208", borderRadius: 2, marginTop: "0.25rem", overflow: "hidden" }}>
                                    <div style={{ width: `${hpPct * 100}%`, height: "100%", background: hpColor, transition: "width 0.3s" }} />
                                </div>

                                {/* Condiciones */}
                                {entry.conditions.length > 0 && (
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.2rem", marginTop: "0.2rem" }}>
                                        {entry.conditions.map(c => {
                                            const cond = CONDITIONS.find(x => x.id === c);
                                            return cond ? (
                                                <span key={c} title={cond.label} style={{ fontSize: "0.7rem" }}>{cond.icon}</span>
                                            ) : null;
                                        })}
                                    </div>
                                )}

                                {/* Acciones */}
                                {isActive && (
                                    <div style={{ display: "flex", gap: "0.25rem", marginTop: "0.25rem" }}>
                                        {[["action","Ac"],["bonus","BA"],["reaction","R"]].map(([k,label]) => (
                                            <button key={k} disabled={!isDM}
                                                onClick={e => { e.stopPropagation(); socketCombat.action(entry.tokenId, k, !entry.actions[k]); }}
                                                style={{ fontSize: "0.58rem", padding: "0.1rem 0.3rem", border: "1px solid #4a3820", borderRadius: 3, cursor: isDM ? "pointer" : "default", background: entry.actions[k] ? "#3a0000" : "#1a3a1a", color: entry.actions[k] ? "#ff8888" : "#88cc88", textDecoration: entry.actions[k] ? "line-through" : "none" }}>
                                                {label}
                                            </button>
                                        ))}
                                        <span style={{ fontSize: "0.58rem", color: entry.movement.used > entry.movement.max ? "#ff6666" : "#887755", marginLeft: "auto" }}>
                                            {entry.movement.used}/{entry.movement.max}ft
                                        </span>
                                    </div>
                                )}

                                {(isActive ? isDM || isMe : isDM && isExpanded) && (
                                    <button className="btn btn-small"
                                        style={{ width: "100%", marginTop: "0.35rem", fontSize: "0.65rem", background: "#3a0000", color: "#ffb0a0", borderColor: "#8a2a1a" }}
                                        onClick={e => { e.stopPropagation(); openAttack(entry.tokenId); }}>
                                        ⚔️ Atacar
                                    </button>
                                )}

                                {isActive && isMe && !isDM && (
                                    <button className="btn btn-small"
                                        style={{ width: "100%", marginTop: "0.35rem", fontSize: "0.65rem" }}
                                        onClick={e => { e.stopPropagation(); socketCombat.next(); }}>
                                        Terminar turno
                                    </button>
                                )}
                            </div>

                            {/* Panel expandido */}
                            {isExpanded && canHp && (
                                <div style={{ background: "#1a1208", borderBottom: "1px solid #2a2010", padding: "0.4rem 0.6rem" }}
                                    onClick={e => e.stopPropagation()}>

                                    {/* HP editor */}
                                    <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", marginBottom: "0.4rem" }}>
                                        <span style={{ fontSize: "0.65rem", color: "#887755" }}>HP</span>
                                        <button onClick={() => socketCombat.setHp(entry.tokenId, entry.hp.current - 1)}
                                            style={{ ...btnStyle, color: "#ff8888" }}>−</button>
                                        <span style={{ fontSize: "0.75rem", minWidth: 24, textAlign: "center", color: hpColor }}>
                                            {entry.hp.current}
                                        </span>
                                        <button onClick={() => socketCombat.setHp(entry.tokenId, Math.min(entry.hp.max, entry.hp.current + 1))}
                                            style={{ ...btnStyle, color: "#88cc88" }}>+</button>
                                        <span style={{ fontSize: "0.65rem", color: "#887755" }}>/{entry.hp.max}</span>
                                        {entry.ac != null && <span style={{ fontSize: "0.65rem", color: "#b8860b" }}>CA {entry.ac}</span>}
                                        {isDM && (
                                            <>
                                                <span style={{ fontSize: "0.65rem", color: "#887755", marginLeft: 4 }}>Max</span>
                                                <button onClick={() => socketCombat.setHp(entry.tokenId, entry.hp.current, entry.hp.max - 1)}
                                                    style={btnStyle}>−</button>
                                                <button onClick={() => socketCombat.setHp(entry.tokenId, entry.hp.current, entry.hp.max + 1)}
                                                    style={btnStyle}>+</button>
                                            </>
                                        )}
                                    </div>

                                    <QuickDamage entry={entry}
                                        onApply={hp => socketCombat.setHp(entry.tokenId, hp)} />

                                    {/* Tiradas de muerte */}
                                    {isDM && entry.hp.current <= 0 && (
                                        <div style={{ marginBottom: "0.4rem" }}>
                                            <div style={{ fontSize: "0.62rem", color: "#887755", marginBottom: "0.2rem" }}>Salvaciones contra muerte</div>
                                            <div style={{ display: "flex", gap: "0.5rem" }}>
                                                <DeathSaves label="✓" count={entry.deathSaves.s} max={3} color="#88cc88"
                                                    onChange={v => socketCombat.deathSave(entry.tokenId, "s", v)} />
                                                <DeathSaves label="✗" count={entry.deathSaves.f} max={3} color="#ff6666"
                                                    onChange={v => socketCombat.deathSave(entry.tokenId, "f", v)} />
                                            </div>
                                        </div>
                                    )}

                                    {/* Condiciones */}
                                    {isDM && (
                                        <div>
                                            <div style={{ fontSize: "0.62rem", color: "#887755", marginBottom: "0.2rem" }}>Condiciones</div>
                                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.2rem" }}>
                                                {CONDITIONS.map(c => {
                                                    const active = entry.conditions.includes(c.id);
                                                    return (
                                                        <button key={c.id} title={c.label}
                                                            onClick={() => socketCombat.condition(entry.tokenId, c.id, !active)}
                                                            style={{ fontSize: "0.75rem", padding: "0.1rem 0.2rem", border: `1px solid ${active ? "#b8860b" : "#3a2e1a"}`, borderRadius: 3, background: active ? "rgba(184,134,11,0.2)" : "transparent", cursor: "pointer" }}>
                                                            {c.icon}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* Movimiento */}
                                    {isDM && isActive && (
                                        <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", marginTop: "0.4rem" }}>
                                            <span style={{ fontSize: "0.62rem", color: "#887755" }}>Mov.</span>
                                            <button onClick={() => socketCombat.movement(entry.tokenId, Math.max(0, entry.movement.used - 5))}
                                                style={btnStyle}>−5</button>
                                            <span style={{ fontSize: "0.72rem", minWidth: 50, textAlign: "center" }}>
                                                {entry.movement.max - entry.movement.used}/{entry.movement.max} ft
                                            </span>
                                            <button onClick={() => socketCombat.movement(entry.tokenId, entry.movement.used + 5)}
                                                style={btnStyle}>+5</button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}

                {combat.active && <AttackLog attacks={combat.attacks} isDM={isDM} onResolve={socketCombat.resolve} />}
            </div>

            {attacker && (
                <AttackDialog
                    key={attacker.tokenId}
                    attacker={attacker}
                    targets={combat.entries.filter(e => e.tokenId !== attacker.tokenId)}
                    options={attackOptions?.tokenId === attacker.tokenId ? attackOptions.attacks : null}
                    onSubmit={socketCombat.attack}
                    onClose={() => setAttackerId(null)}
                />
            )}
        </div>
    );
}

// ── Sub-componentes ──────────────────────────────────────────────────────────

const btnStyle = {
    fontSize: "0.65rem", padding: "0.1rem 0.3rem",
    border: "1px solid #4a3820", borderRadius: 3,
    background: "#2e1a0e", color: "#e8d5b7", cursor: "pointer"
};

/** Aplica de golpe una cantidad de daño o curación. */
function QuickDamage({ entry, onApply }) {
    const [amount, setAmount] = useState("");
    const value = Math.floor(Number(amount));
    const valid = value > 0;

    const apply = (sign) => {
        if (!valid) return;
        onApply(Math.max(0, Math.min(entry.hp.max, entry.hp.current + sign * value)));
        setAmount("");
    };

    return (
        <form onSubmit={e => { e.preventDefault(); apply(-1); }}
            style={{ display: "flex", gap: "0.3rem", marginBottom: "0.4rem" }}>
            <input type="number" min="1" inputMode="numeric" value={amount}
                aria-label={`Cantidad de daño o curación para ${entry.name}`}
                placeholder="Cant."
                onChange={e => setAmount(e.target.value)}
                style={{ width: 56, fontSize: "0.72rem", textAlign: "center", background: "#2e1a0e", color: "#e8d5b7", border: "1px solid #4a3820", borderRadius: 3, padding: "0.15rem" }} />
            <button type="submit" disabled={!valid} style={{ ...btnStyle, flex: 1, color: "#ff8888", opacity: valid ? 1 : 0.5 }}>Daño</button>
            <button type="button" disabled={!valid} onClick={() => apply(1)} style={{ ...btnStyle, flex: 1, color: "#88cc88", opacity: valid ? 1 : 0.5 }}>Curar</button>
        </form>
    );
}

function DeathSaves({ label, count, max, color, onChange }) {
    return (
        <div style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
            <span style={{ fontSize: "0.65rem", color }}>{label}</span>
            {Array.from({ length: max }, (_, i) => (
                <button key={i} onClick={() => onChange(i < count ? i : i + 1)}
                    style={{ width: 14, height: 14, borderRadius: "50%", border: `1px solid ${color}`, background: i < count ? color : "transparent", cursor: "pointer", padding: 0 }} />
            ))}
        </div>
    );
}
