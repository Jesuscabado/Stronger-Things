import { useMemo, useState } from "react";
import { translateCategory } from "../../utils/categoryLabels.js";

// Ignora mayúsculas y acentos: "pocion" encuentra "Poción"
const normalize = (text) =>
    (text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Selector de objetos del catálogo mediante búsqueda por nombre o categoría.
 *
 * Props:
 * - items: BaseObject[]      → catálogo completo
 * - selectedId: string       → id elegido ("" si no hay ninguno)
 * - onSelect: (id) => void
 */
export default function ItemSearch({ items, selectedId, onSelect }) {
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);

    const results = useMemo(() => {
        const words = normalize(query).split(/\s+/).filter(Boolean);
        return items
            .filter(o => {
                const haystack = normalize(`${o.name} ${translateCategory(o.category)}`);
                return words.every(w => haystack.includes(w));
            })
            .sort((a, b) => a.name.localeCompare(b.name, "es"));
    }, [items, query]);

    const selected = items.find(o => o._id === selectedId);

    const choose = (item) => {
        onSelect(item._id);
        setQuery("");
        setActive(0);
    };

    const handleKeyDown = (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const delta = e.key === "ArrowDown" ? 1 : -1;
            const next = Math.min(Math.max(active + delta, 0), Math.max(results.length - 1, 0));
            setActive(next);
            document.getElementById(`item-option-${next}`)?.scrollIntoView({ block: "nearest" });
        } else if (e.key === "Enter") {
            e.preventDefault(); // no enviar el formulario mientras se busca
            if (results[active]) choose(results[active]);
        }
    };

    if (selected) {
        return (
            <div className="item-search__selected">
                <span>
                    <strong>{selected.name}</strong>{" "}
                    <span className="item-search__category">{translateCategory(selected.category)}</span>
                </span>
                <button type="button" className="btn btn-small" onClick={() => onSelect("")}>Cambiar</button>
            </div>
        );
    }

    return (
        <div className="item-search">
            <input
                type="search"
                role="combobox"
                aria-expanded="true"
                aria-controls="item-search-results"
                aria-activedescendant={results[active] ? `item-option-${active}` : undefined}
                placeholder="🔍 Buscar por nombre o categoría..."
                value={query}
                onChange={(e) => { setQuery(e.target.value); setActive(0); }}
                onKeyDown={handleKeyDown}
                autoComplete="off"
                autoFocus
            />
            {results.length === 0 ? (
                <div className="item-search__empty">Ningún objeto coincide con la búsqueda.</div>
            ) : (
                <ul id="item-search-results" className="item-search__results" role="listbox">
                    {results.map((o, i) => (
                        <li
                            key={o._id}
                            id={`item-option-${i}`}
                            role="option"
                            aria-selected={i === active}
                            className={`item-search__option ${i === active ? "item-search__option--active" : ""}`}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => choose(o)}
                        >
                            <span>{o.name}</span>
                            <span className="item-search__category">{translateCategory(o.category)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
