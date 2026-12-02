import { useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { authApi } from "../../api/auth.js";
import { UI_STYLES } from "../../config/uiStyles.js";

/** Selector del estilo visual en "Mi cuenta". Aplica al instante y guarda en el perfil. */
export default function StylePicker() {
    const { user, updateUser } = useAuth();
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const current = user?.uiStyle || "";

    const choose = async (id) => {
        if (id === current || saving) return;
        setError("");
        setSaving(true);
        updateUser({ uiStyle: id });           // optimista: se aplica ya
        try {
            await authApi.setUiStyle(id);
        } catch (err) {
            updateUser({ uiStyle: current });  // revierte
            setError(err.message || "No se pudo guardar el estilo");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="style-picker" role="radiogroup" aria-label="Estilo visual">
            {UI_STYLES.map(s => (
                <button
                    key={s.id || "clasico"}
                    type="button"
                    role="radio"
                    aria-checked={current === s.id}
                    className={`style-picker__option${current === s.id ? " is-active" : ""}`}
                    onClick={() => choose(s.id)}
                >
                    <span className="style-picker__swatches" aria-hidden="true">
                        {s.colors.map(c => <i key={c} style={{ background: c }} />)}
                    </span>
                    <span className="style-picker__name">{s.name}</span>
                    <span className="style-picker__desc">{s.desc}</span>
                </button>
            ))}
            {error && <div className="alert" style={{ gridColumn: "1 / -1" }}>{error}</div>}
        </div>
    );
}
