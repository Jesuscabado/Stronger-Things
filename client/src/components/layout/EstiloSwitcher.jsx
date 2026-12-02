import { useEffect, useState } from "react";

// TEMPORAL: selector para comparar los estilos medievales. Se elimina al elegir uno.
const KEY = "strongerthings-estilo";
const ESTILOS = [
    ["", "Actual"],
    ["manuscrito", "Manuscrito"],
    ["castillo", "Castillo"],
    ["taberna", "Taberna"],
    ["psone", "PSone"]
];

const leer = () => {
    try {
        const q = new URLSearchParams(window.location.search).get("estilo");
        if (q !== null) return q;
        return localStorage.getItem(KEY) || "";
    } catch {
        return "";
    }
};

export default function EstiloSwitcher() {
    const [estilo, setEstilo] = useState(leer);

    useEffect(() => {
        const el = document.documentElement;
        if (estilo) el.setAttribute("data-estilo", estilo);
        else el.removeAttribute("data-estilo");
        try { localStorage.setItem(KEY, estilo); } catch { /* sin storage */ }
    }, [estilo]);

    return (
        <div className="estilo-switcher" role="group" aria-label="Estilo visual (prueba)">
            {ESTILOS.map(([id, nombre]) => (
                <button key={id} type="button" aria-pressed={estilo === id} onClick={() => setEstilo(id)}>
                    {nombre}
                </button>
            ))}
        </div>
    );
}
