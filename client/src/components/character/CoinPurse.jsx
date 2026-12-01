import { useEffect, useState } from "react";

const COINS = [
    { field: "gold",   label: "Oro",   abbr: "po" },
    { field: "silver", label: "Plata", abbr: "pp" },
    { field: "copper", label: "Cobre", abbr: "pc" }
];

// Las monedas son siempre enteros no negativos
const toCoins = (value) => Math.max(0, Math.floor(Number(value) || 0));

const readPurse = (character) =>
    Object.fromEntries(COINS.map(c => [c.field, String(character[c.field] ?? 0)]));

/**
 * Bolsa de monedas: permite sumar, restar o escribir la cantidad de cada tipo.
 * Los cambios se envían juntos al pulsar "Guardar".
 */
export default function CoinPurse({ character, onUpdate }) {
    const [draft, setDraft] = useState(() => readPurse(character));

    // Si el personaje cambia en el servidor, partimos de los valores nuevos
    useEffect(() => {
        setDraft(readPurse(character));
    }, [character.gold, character.silver, character.copper]);

    const changed = COINS.some(c => toCoins(draft[c.field]) !== (character[c.field] ?? 0));

    const setCoin = (field, value) => setDraft(prev => ({ ...prev, [field]: value }));
    const step = (field, delta) =>
        setDraft(prev => ({ ...prev, [field]: String(toCoins(toCoins(prev[field]) + delta)) }));

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!changed) return;
        onUpdate(Object.fromEntries(COINS.map(c => [c.field, toCoins(draft[c.field])])));
    };

    return (
        <form className="scroll-card coin-purse" onSubmit={handleSubmit}>
            <h2>💰 Monedas</h2>
            <div className="coin-purse__grid">
                {COINS.map(({ field, label, abbr }) => (
                    <div key={field} className={`coin-purse__coin coin-purse__coin--${field}`}>
                        <label htmlFor={`coin-${field}`}>{label} ({abbr})</label>
                        <div className="coin-purse__controls">
                            <button type="button" className="btn btn-small" onClick={() => step(field, -1)} aria-label={`Restar 1 de ${label.toLowerCase()}`}>−</button>
                            <input
                                id={`coin-${field}`}
                                className="rpg-number"
                                type="number" min="0" step="1" inputMode="numeric"
                                value={draft[field]}
                                onChange={(e) => setCoin(field, e.target.value)}
                                onFocus={(e) => e.target.select()}
                            />
                            <button type="button" className="btn btn-small" onClick={() => step(field, 1)} aria-label={`Sumar 1 de ${label.toLowerCase()}`}>+</button>
                        </div>
                    </div>
                ))}
            </div>
            {changed && (
                <div className="coin-purse__actions">
                    <button type="submit" className="btn btn-primary btn-small">Guardar</button>
                    <button type="button" className="btn btn-small" onClick={() => setDraft(readPurse(character))}>Cancelar</button>
                </div>
            )}
        </form>
    );
}
