import { useEffect } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { UI_STYLE_IDS, STYLE_STORAGE_KEY } from "../../config/uiStyles.js";

/**
 * Aplica el estilo visual elegido (atributo data-estilo en <html>).
 * Con sesión manda el valor del perfil; sin sesión (login, páginas legales)
 * se usa el último estilo recordado en este navegador.
 */
export default function EstiloApplier() {
    const { user } = useAuth();
    const fromProfile = user?.uiStyle;

    useEffect(() => {
        let style = "";
        try { style = localStorage.getItem(STYLE_STORAGE_KEY) || ""; } catch { /* sin storage */ }
        if (typeof fromProfile === "string") style = fromProfile;
        if (!UI_STYLE_IDS.includes(style)) style = "";

        const el = document.documentElement;
        if (style) el.setAttribute("data-estilo", style);
        else el.removeAttribute("data-estilo");
        try { localStorage.setItem(STYLE_STORAGE_KEY, style); } catch { /* sin storage */ }
    }, [fromProfile]);

    return null;
}
