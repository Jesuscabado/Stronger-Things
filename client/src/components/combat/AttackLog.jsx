import { useState } from "react";

const OUTCOME = {
    crit:    { text: "¡Crítico!", color: "#ffd700" },
    hit:     { text: "Acierta",   color: "#88cc88" },
    miss:    { text: "Falla",     color: "#ff8888" },
    unknown: { text: "Decide el DM", color: "#ffcc44" }
};

const small = { fontSize: "0.65rem", padding: "0.15rem 0.4rem", border: "1px solid #4a3820", borderRadius: 3, background: "#2e1a0e", color: "#e8d5b7", cursor: "pointer" };

function Record({ record, isDM, onResolve }) {
    const [damage, setDamage] = useState(String(record.damage));
    const outcome = OUTCOME[record.outcome];
    const pending = record.status === "pending";

    return (
        <li style={{ padding: "0.4rem 0.6rem", borderBottom: "1px solid #2a2010", background: pending ? "rgba(255,204,68,0.08)" : "transparent", fontSize: "0.7rem", lineHeight: 1.45 }}>
            <div><strong>{record.attackerName}</strong> → {record.targetName}: {record.name}</div>
            <div>
                <span style={{ color: outcome.color }}>{outcome.text}</span>
                {" · "}{record.total} (d20: {record.rolls.length > 1 ? `${record.rolls.join(" y ")}` : record.natural}
                {record.bonus ? ` ${record.bonus > 0 ? "+" : ""}${record.bonus}` : ""})
                {record.mode === "manual" && " · dados físicos"}
            </div>
            {record.status === "applied" && <div>{record.damage} de daño {record.damageType}</div>}
            {record.status === "discarded" && <div style={{ color: "#887755" }}>Descartado por el DM</div>}
            {pending && !isDM && <div style={{ color: "#ffcc44" }}>{record.damage} de daño, pendiente del DM</div>}
            {pending && isDM && (
                <div style={{ display: "flex", gap: "0.3rem", alignItems: "center", marginTop: "0.25rem" }}>
                    <input type="number" min="0" value={damage} onChange={e => setDamage(e.target.value)}
                        aria-label={`Daño a ${record.targetName}`}
                        style={{ width: 48, fontSize: "0.72rem", textAlign: "center", background: "#2e1a0e", color: "#e8d5b7", border: "1px solid #4a3820", borderRadius: 3 }} />
                    <button style={{ ...small, color: "#ff8888" }} disabled={damage === ""}
                        onClick={() => onResolve(record.id, true, Number(damage))}>Aplicar daño</button>
                    <button style={small} onClick={() => onResolve(record.id, false)}>Descartar</button>
                </div>
            )}
        </li>
    );
}

/** Registro de ataques del combate, el más reciente arriba. */
export default function AttackLog({ attacks = [], isDM, onResolve }) {
    if (!attacks.length) return null;
    return (
        <section style={{ borderTop: "2px solid #3a2e1a" }}>
            <div style={{ padding: "0.35rem 0.6rem", fontSize: "0.65rem", textTransform: "uppercase", letterSpacing: "0.08em", color: "#b8860b" }}>Ataques</div>
            <ul aria-live="polite" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {[...attacks].reverse().map(a => <Record key={a.id} record={a} isDM={isDM} onResolve={onResolve} />)}
            </ul>
        </section>
    );
}
