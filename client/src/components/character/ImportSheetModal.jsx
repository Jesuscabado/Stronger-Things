import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { charactersApi } from "../../api/characters.js";
import { translateClass, translateRace } from "../../utils/dndLabels.js";

const sameName = (a, b) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

/**
 * Importar un personaje desde la hoja rellenable (PDF descargado de la ficha).
 * 1) Se elige el PDF y se previsualiza lo detectado (no se guarda nada).
 * 2) Se confirma: crear un personaje nuevo o sobrescribir uno existente.
 */
export default function ImportSheetModal({ characters, onClose }) {
    const navigate = useNavigate();
    const inputRef = useRef(null);
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [mode, setMode] = useState("create");
    const [targetId, setTargetId] = useState("");
    const [keepPdf, setKeepPdf] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape" && !busy) onClose(); };
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", onKey);
        return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
    }, [busy, onClose]);

    const runPreview = async (pdf, target = "") => {
        setBusy(true);
        setError("");
        try {
            return await charactersApi.importPdfPreview(pdf, target || undefined);
        } catch (err) {
            setError(err.message);
            return null;
        } finally {
            setBusy(false);
        }
    };

    const handleFile = async (e) => {
        const pdf = e.target.files[0];
        e.target.value = "";
        if (!pdf) return;
        setFile(pdf);
        setPreview(null);
        const result = await runPreview(pdf);
        if (!result) return;
        setPreview(result);
        // Si ya existe un personaje con ese nombre, lo razonable es sobrescribirlo
        const existing = characters.find(c => sameName(c.name, result.data.name));
        if (existing) {
            setMode("overwrite");
            setTargetId(existing._id);
            const withTarget = await runPreview(pdf, existing._id);
            if (withTarget) setPreview(withTarget);
        } else {
            setMode("create");
            setTargetId("");
        }
    };

    // Al elegir qué personaje sobrescribir, se vuelve a calcular qué se perdería
    const chooseTarget = async (id) => {
        setTargetId(id);
        const result = await runPreview(file, id);
        if (result) setPreview(result);
    };

    const chooseMode = async (next) => {
        setMode(next);
        if (next === "create") {
            setTargetId("");
            const result = await runPreview(file);
            if (result) setPreview(result);
        }
    };

    const removed = preview?.willRemove ? [...preview.willRemove.inventory, ...preview.willRemove.spells] : [];
    const canConfirm = preview && !busy && (mode === "create" ? preview.canCreate : !!targetId && preview.target?._id === targetId);

    const handleConfirm = async () => {
        if (mode === "overwrite") {
            const lost = removed.length ? `\n\nSe eliminarán: ${removed.join(", ")}.` : "";
            if (!confirm(`¿Sobrescribir «${preview.target.name}» con los datos de la hoja?${lost}`)) return;
        }
        setBusy(true);
        setError("");
        try {
            const { character } = await charactersApi.importPdfConfirm(file, { mode, targetId, keepPdf });
            onClose();
            navigate(`/characters/${character._id}`);
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    const data = preview?.data || {};
    const matched = (list) => list.filter(i => i.matched).length;

    return (
        <div className="modal-overlay" onClick={() => !busy && onClose()}>
            <div className="modal-content" style={{ maxWidth: "640px" }} onClick={(e) => e.stopPropagation()}>
                <button className="modal-close" onClick={onClose} disabled={busy}>×</button>
                <h2>Importar hoja de personaje</h2>
                <p style={{ color: "var(--ink-faded)", marginTop: 0 }}>
                    Sube tu hoja en PDF: la rellenable que descargas desde la ficha de un personaje o la hoja rellenable oficial de D&amp;D 5e (en inglés). No se leen fotos, escaneos ni PDF sin campos rellenables.
                </p>

                {error && <div className="alert">{error}</div>}

                <input ref={inputRef} type="file" accept="application/pdf" onChange={handleFile} hidden />
                <button className="btn btn-primary" onClick={() => inputRef.current?.click()} disabled={busy}>
                    {file ? "Elegir otro PDF" : "Elegir PDF"}
                </button>
                {file && <span style={{ marginLeft: "0.7rem", color: "var(--ink-faded)" }}>{file.name}</span>}
                {busy && <p>Leyendo la hoja...</p>}

                {preview && (
                    <>
                        <h3 style={{ margin: "1.2rem 0 0.6rem" }}>Esto es lo que se ha detectado</h3>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "0.2rem 1.5rem" }}>
                            <Row label="Nombre" value={data.name} />
                            <Row label="Clase" value={data.charClass && translateClass(data.charClass)} />
                            <Row label="Raza" value={data.race && translateRace(data.race)} />
                            <Row label="Nivel" value={data.level} />
                            <Row label="Puntos de golpe" value={data.hitPoints && `${data.hitPoints.current ?? "—"} / ${data.hitPoints.max ?? "—"}`} />
                            <Row label="Clase de armadura" value={data.combatStats?.armorClass} />
                            <Row label="Monedas" value={`${data.gold ?? 0} po · ${data.silver ?? 0} pp · ${data.copper ?? 0} pc`} />
                            <Row label="Objetos" value={`${matched(preview.inventory)} de ${preview.inventory.length} reconocidos`} />
                            <Row label="Conjuros" value={`${matched(preview.spells)} de ${preview.spells.length} reconocidos`} />
                        </div>

                        {preview.warnings.length > 0 && (
                            <div className="alert" style={{ marginTop: "1rem" }}>
                                <strong>Avisos ({preview.warnings.length})</strong>
                                <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.2rem", maxHeight: "9rem", overflowY: "auto" }}>
                                    {preview.warnings.map((w, i) => <li key={i}>{w}</li>)}
                                </ul>
                            </div>
                        )}
                        {preview.ignoredFields.length > 0 && (
                            <p style={{ fontSize: "max(0.85rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                                Campos desconocidos ignorados: {preview.ignoredFields.join(", ")}
                            </p>
                        )}

                        <h3 style={{ margin: "1.2rem 0 0.6rem" }}>¿Qué quieres hacer?</h3>
                        <label style={{ display: "block", marginBottom: "0.4rem" }}>
                            <input type="radio" name="import-mode" checked={mode === "create"} onChange={() => chooseMode("create")} style={{ width: "auto", marginRight: "0.5rem" }} />
                            Crear un personaje nuevo
                        </label>
                        {mode === "create" && !preview.canCreate && (
                            <p style={{ color: "var(--blood, #8b1a1a)", margin: "0 0 0.5rem 1.6rem" }}>
                                {preview.data.name
                                    ? `Ya tienes un personaje llamado «${preview.data.name}». Elige sobrescribirlo o cambia el nombre en el PDF.`
                                    : "La hoja no tiene nombre de personaje."}
                            </p>
                        )}
                        <label style={{ display: "block", marginBottom: "0.4rem" }}>
                            <input type="radio" name="import-mode" checked={mode === "overwrite"} onChange={() => chooseMode("overwrite")} disabled={characters.length === 0} style={{ width: "auto", marginRight: "0.5rem" }} />
                            Sobrescribir uno de mis personajes
                        </label>
                        {mode === "overwrite" && (
                            <div style={{ margin: "0 0 0.5rem 1.6rem" }}>
                                <select value={targetId} onChange={(e) => chooseTarget(e.target.value)} disabled={busy}>
                                    <option value="">— Selecciona —</option>
                                    {characters.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                                </select>
                                {preview.target && removed.length > 0 && (
                                    <p style={{ color: "var(--blood, #8b1a1a)", marginBottom: 0 }}>
                                        Se eliminarán de «{preview.target.name}»: {removed.join(", ")}.
                                    </p>
                                )}
                                <p style={{ fontSize: "max(0.85rem, var(--fs-min))", color: "var(--ink-faded)", marginBottom: 0 }}>
                                    Solo se cambian los datos que trae la hoja. Se conservan avatar, diario y las notas y la durabilidad de los objetos que sigan en la hoja.
                                </p>
                            </div>
                        )}

                        <label style={{ display: "block", margin: "1rem 0" }}>
                            <input type="checkbox" checked={keepPdf} onChange={(e) => setKeepPdf(e.target.checked)} style={{ width: "auto", marginRight: "0.5rem" }} />
                            Guardar también este PDF en la pestaña «Hoja PDF» del personaje
                        </label>

                        <div style={{ display: "flex", gap: "0.5rem" }}>
                            <button className="btn btn-primary" onClick={handleConfirm} disabled={!canConfirm}>
                                {mode === "create" ? "Crear personaje" : "Sobrescribir personaje"}
                            </button>
                            <button className="btn" onClick={onClose} disabled={busy}>Cancelar</button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

function Row({ label, value }) {
    return (
        <div style={{ marginBottom: "0.4rem" }}>
            <div style={{ fontSize: "max(0.75rem, var(--fs-min))", color: "var(--ink-faded)", textTransform: "uppercase", fontFamily: "var(--font-label)", letterSpacing: "0.5px" }}>{label}</div>
            <div>{value === undefined || value === "" || value === null ? "—" : value}</div>
        </div>
    );
}
