import { useEffect, useState } from "react";
import { conditionById } from "../utils/conditions.js";
import { useParams, useNavigate, Link } from "react-router-dom";
import { charactersApi } from "../api/characters.js";
import { objectsApi } from "../api/objects.js";
import { translateClass, translateRace, translateAlignment } from "../utils/dndLabels.js";
import { translateCategory } from "../utils/categoryLabels.js";
import PDFPreviewModal from "../components/ui/PDFPreviewModal.jsx";
import Tabs from "../components/layout/Tabs.jsx";
import ClassGuide from "../components/character/ClassGuide.jsx";
import GeneralSection from "../components/character/GeneralSection.jsx";
import StatsSection from "../components/character/StatsSection.jsx";
import CombatSection from "../components/character/CombatSection.jsx";
import PersonalitySection from "../components/character/PersonalitySection.jsx";
import SpellsSection from "../components/character/SpellsSection.jsx";
import DiarySection from "../components/character/DiarySection.jsx";
import CoinPurse from "../components/character/CoinPurse.jsx";
import ItemSearch from "../components/character/ItemSearch.jsx";
import MapSpritePicker from "../components/character/MapSpritePicker.jsx";
import PortraitEditor from "../components/character/PortraitEditor.jsx";

const formatFileSize = (bytes) => {
    if (!bytes) return "0 KB";
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// Retrato cuadrado con marco claro biselado (estilo carta de JRPG)
const portraitFrame = {
    width: "clamp(120px, 22vw, 180px)", aspectRatio: "1", boxSizing: "border-box",
    border: "4px solid #d9dce6", borderRadius: "8px",
    boxShadow: "0 0 0 2px #5b6078, 0 4px 10px var(--shadow)", display: "block"
};

export default function CharacterDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [character, setCharacter] = useState(null);
    const [catalog, setCatalog] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [showAddItem, setShowAddItem] = useState(false);
    const [newItem, setNewItem] = useState({ baseObject: "", customName: "", quantity: 1, durability: 100 });
    const [editingItem, setEditingItem] = useState(null);
    const [showPreview, setShowPreview] = useState(false);
    const [downloadingFillable, setDownloadingFillable] = useState(false);
    const [showPortrait, setShowPortrait] = useState(false);

    /* Carga inicial: solo se ejecuta una vez al montar.
       Después, todas las modificaciones aplican el personaje devuelto
       por el backend directamente al estado, sin recargar. */
    useEffect(() => {
        let cancelled = false;
        const initialLoad = async () => {
            try {
                const [charData, catData] = await Promise.all([
                    charactersApi.get(id),
                    objectsApi.list()
                ]);
                if (cancelled) return;
                setCharacter(charData);
                setCatalog(catData);
            } catch (err) {
                if (!cancelled) setError(err.message);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        initialLoad();
        return () => { cancelled = true; };
    }, [id]);

    const flash = (msg) => {
        setSuccess(msg);
        setTimeout(() => setSuccess(""), 2000);
    };

    /**
     * Aplica el personaje devuelto por el backend al estado.
     * Si el backend no devuelve el personaje completo (algunos endpoints
     * devuelven solo el cambio), recargamos como fallback.
     */
    const applyUpdate = async (updatedCharacter, fallbackOnFail = true) => {
        if (updatedCharacter && updatedCharacter._id) {
            setCharacter(updatedCharacter);
        } else if (fallbackOnFail) {
            try {
                const fresh = await charactersApi.get(id);
                setCharacter(fresh);
            } catch (err) {
                setError(err.message);
            }
        }
    };

    /* ─── Update genérico de campos ─── */
    const updateField = async (fieldOrPayload, value) => {
        const payload = typeof fieldOrPayload === "string"
            ? { [fieldOrPayload]: value }
            : fieldOrPayload;
        try {
            const updated = await charactersApi.update(id, payload);
            await applyUpdate(updated);
            flash("Guardado");
        } catch (err) {
            setError(err.message);
        }
    };

    /* ─── Inventario ─── */
    const handleAddItem = async (e) => {
        e.preventDefault();
        try {
            const updated = await charactersApi.addItem(id, {
                baseObject: newItem.baseObject,
                customName: newItem.customName || undefined,
                quantity: Number(newItem.quantity),
                durability: Number(newItem.durability)
            });
            await applyUpdate(updated);
            setNewItem({ baseObject: "", customName: "", quantity: 1, durability: 100 });
            setShowAddItem(false);
            flash("Item añadido");
        } catch (err) { setError(err.message); }
    };

    const handleToggleEquipped = async (itemId, current) => {
        try {
            const updated = await charactersApi.updateItem(id, itemId, { equipped: !current });
            await applyUpdate(updated);
        } catch (err) { setError(err.message); }
    };

    const handleUpdateDurability = async (itemId, newValue) => {
        try {
            const updated = await charactersApi.updateItem(id, itemId, { durability: Number(newValue) });
            await applyUpdate(updated);
        } catch (err) { setError(err.message); }
    };

    const handleDeleteItem = async (itemId) => {
        if (!confirm("¿Dropear este item?")) return;
        try {
            const updated = await charactersApi.removeItem(id, itemId);
            await applyUpdate(updated);
            flash("Item eliminado");
        } catch (err) { setError(err.message); }
    };

    const handleSaveItemEdit = async (e) => {
        e.preventDefault();
        try {
            const updated = await charactersApi.updateItem(id, editingItem._id, {
                customName: editingItem.customName || "",
                quantity: Number(editingItem.quantity),
                durability: Number(editingItem.durability),
                equipped: editingItem.equipped,
                notes: editingItem.notes || ""
            });
            await applyUpdate(updated);
            setEditingItem(null);
            flash("Item actualizado");
        } catch (err) { setError(err.message); }
    };

    /* ─── Hoja PDF ─── */
    const handleUploadSheet = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            await charactersApi.uploadSheet(id, file);
            const fresh = await charactersApi.get(id);
            setCharacter(fresh);
            flash("Hoja de personaje subida");
        } catch (err) { setError(err.message); }
    };

    const handleDownloadSheet = async () => {
        try {
            const blob = await charactersApi.downloadSheet(id);
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = character.characterSheet?.filename || "character-sheet.pdf";
            a.click();
            URL.revokeObjectURL(url);
        } catch (err) { setError(err.message); }
    };

    const handleDownloadFillableSheet = async () => {
        setDownloadingFillable(true);
        try {
            const blob = await charactersApi.downloadFillableSheet(id);
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `Hoja - ${character.name}.pdf`;
            a.click();
            URL.revokeObjectURL(url);
        } catch (err) { setError(err.message); }
        finally { setDownloadingFillable(false); }
    };

    const handleDeleteSheet = async () => {
        if (!confirm("¿Eliminar la hoja de personaje?")) return;
        try {
            await charactersApi.deleteSheet(id);
            const fresh = await charactersApi.get(id);
            setCharacter(fresh);
            flash("Hoja eliminada");
        } catch (err) { setError(err.message); }
    };

    /* ─── Avatar ─── */
    const handleUploadAvatar = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            await charactersApi.uploadAvatar(id, file);
            const fresh = await charactersApi.get(id);
            setCharacter(fresh);
            flash("Avatar actualizado");
        } catch (err) { setError(err.message); }
    };

    const handleDeleteAvatar = async () => {
        if (!confirm("¿Eliminar el avatar?")) return;
        try {
            await charactersApi.deleteAvatar(id);
            const fresh = await charactersApi.get(id);
            setCharacter(fresh);
            flash("Avatar eliminado");
        } catch (err) { setError(err.message); }
    };

    /* ─── Hechizos ─── */
    const handleAddSpell = async (data) => {
        try {
            const updated = await charactersApi.addSpell(id, data);
            await applyUpdate(updated);
            flash("Hechizo aprendido");
        } catch (err) { setError(err.message); }
    };

    const handleUpdateSpell = async (knownId, data) => {
        try {
            const updated = await charactersApi.updateSpell(id, knownId, data);
            await applyUpdate(updated);
        } catch (err) { setError(err.message); }
    };

    const handleRemoveSpell = async (knownId) => {
        if (!confirm("¿Olvidar este hechizo?")) return;
        try {
            const updated = await charactersApi.removeSpell(id, knownId);
            await applyUpdate(updated);
            flash("Hechizo olvidado");
        } catch (err) { setError(err.message); }
    };

    /* ─── Diario ─── */
const handleAddDiaryEntry = async (data) => {
    try {
        const updated = await charactersApi.addDiaryEntry(id, data);
        await applyUpdate(updated);
        flash("Entrada añadida al diario");
    } catch (err) { setError(err.message); }
};

const handleUpdateDiaryEntry = async (entryId, data) => {
    try {
        const updated = await charactersApi.updateDiaryEntry(id, entryId, data);
        await applyUpdate(updated);
        flash("Entrada actualizada");
    } catch (err) { setError(err.message); }
};

const handleRemoveDiaryEntry = async (entryId) => {
    try {
        const updated = await charactersApi.removeDiaryEntry(id, entryId);
        await applyUpdate(updated);
        flash("Entrada eliminada");
    } catch (err) { setError(err.message); }
};

    if (loading) return <div className="loading">Consultando los pergaminos...</div>;
    if (!character) return <div className="container"><div className="alert">{error || "Personaje no encontrado"}</div></div>;

    const generalTab = (
        <>
            <GeneralSection character={character} onUpdate={updateField} />
            <CoinPurse character={character} onUpdate={updateField} />
        </>
    );
    const statsTab = <StatsSection character={character} onUpdate={updateField} />;
    const combatTab = <CombatSection character={character} onUpdate={updateField} />;
    const personalityTab = <PersonalitySection character={character} onUpdate={updateField} />;
    const spellsTab = (
        <SpellsSection
            character={character}
            onUpdate={updateField}
            onAddSpell={handleAddSpell}
            onUpdateSpell={handleUpdateSpell}
            onRemoveSpell={handleRemoveSpell}
        />
    );
    const diaryTab = (
    <DiarySection
        character={character}
        onAddEntry={handleAddDiaryEntry}
        onUpdateEntry={handleUpdateDiaryEntry}
        onRemoveEntry={handleRemoveDiaryEntry}
    />
    );

    const inventoryTab = (
        <div className="scroll-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 style={{ margin: 0 }}>🎒 Inventario</h2>
                <button className="btn btn-small btn-primary" onClick={() => setShowAddItem(!showAddItem)}>
                    {showAddItem ? "Cancelar" : "+ Añadir item"}
                </button>
            </div>

            {showAddItem && (
                <form onSubmit={handleAddItem} style={{ marginBottom: "1.5rem", padding: "1rem", background: "var(--parchment)", border: "1px dashed var(--parchment-shadow)" }}>
                    <div className="grid grid-2">
                        <div className="field">
                            <label>Objeto del catálogo</label>
                            <ItemSearch
                                items={catalog}
                                selectedId={newItem.baseObject}
                                onSelect={(baseObject) => setNewItem(prev => ({ ...prev, baseObject }))}
                            />
                        </div>
                        <div className="field">
                            <label>Nombre personalizado (opcional)</label>
                            <input value={newItem.customName} onChange={(e) => setNewItem({ ...newItem, customName: e.target.value })} placeholder="Andúril" />
                        </div>
                        <div className="field">
                            <label>Cantidad</label>
                            <input type="number" min="1" value={newItem.quantity} onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })} />
                        </div>
                        <div className="field">
                            <label>Durabilidad</label>
                            <input type="number" min="0" max="100" value={newItem.durability} onChange={(e) => setNewItem({ ...newItem, durability: e.target.value })} />
                        </div>
                    </div>
                    <button className="btn btn-primary btn-small" type="submit" disabled={!newItem.baseObject}>Añadir al inventario</button>
                </form>
            )}

            {!character.inventory || character.inventory.length === 0 ? (
                <div className="empty">Las alforjas están vacías.</div>
            ) : (
                <ul className="inventory-list">
                    {character.inventory.map(item => (
                        <li key={item._id} className="inventory-item">
                            <div>
                                <div className="inventory-item__name">
                                    {item.customName ? (
                                        <>
                                            <span className="inventory-item__custom">{item.customName}</span>
                                            <span style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}> ({item.baseObject?.name})</span>
                                        </>
                                    ) : item.baseObject?.name}
                                    {item.equipped && <span className="equipped-badge" style={{ marginLeft: "0.5rem" }}>equipada</span>}
                                </div>
                                <div style={{ fontSize: "max(0.85rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                                    {translateCategory(item.baseObject?.category)}
                                    {item.baseObject?.stats?.damage && ` • ${item.baseObject.stats.damage} ${item.baseObject.stats.damageType}`}
                                    {item.baseObject?.stats?.armorClass && ` • CA ${item.baseObject.stats.armorClass}`}
                                    {item.quantity > 1 && ` • x${item.quantity}`}
                                </div>
                                {item.notes && (
                                    <div style={{ fontSize: "max(0.8rem, var(--fs-min))", color: "var(--ink-faded)", fontStyle: "italic", marginTop: "0.2rem" }}>
                                        "{item.notes}"
                                    </div>
                                )}
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.2rem" }}>
                                <input
                                    type="range" min="0" max="100" value={item.durability ?? 100}
                                    onChange={(e) => handleUpdateDurability(item._id, e.target.value)}
                                    style={{ width: "100px" }}
                                />
                                <span style={{ fontSize: "max(0.75rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                                    {item.durability ?? 100}/100
                                </span>
                            </div>
                            <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                                <button className="btn btn-small" onClick={() => handleToggleEquipped(item._id, item.equipped)}>
                                    {item.equipped ? "Desequipar" : "Equipar"}
                                </button>
                                <button className="btn btn-small" onClick={() => setEditingItem({ ...item })}>
                                    Editar
                                </button>
                            </div>
                            <button className="btn btn-small btn-danger" onClick={() => handleDeleteItem(item._id)}>×</button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );

    const sheetTab = (
        <div className="scroll-card">
            <h2>📜 Hoja de personaje</h2>
            {character.characterSheet?.filename ? (
                <div>
                    <p style={{ marginBottom: "1rem" }}>
                        <strong>{character.characterSheet.filename}</strong>{" "}
                        <span style={{ color: "var(--ink-faded)" }}>
                            ({formatFileSize(character.characterSheet.size)})
                        </span>
                    </p>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        <button className="btn btn-primary" onClick={() => setShowPreview(true)}>
                            👁 Previsualizar
                        </button>
                        <button className="btn btn-gold" onClick={handleDownloadSheet}>⬇ Descargar</button>
                        <button className="btn btn-danger btn-small" onClick={handleDeleteSheet}>Eliminar</button>
                    </div>
                </div>
            ) : (
                <div>
                    <p style={{ marginBottom: "1rem", color: "var(--ink-faded)" }}>
                        Sube tu hoja de personaje en PDF (máx 50MB).
                    </p>
                    <label className="btn btn-primary">
                        Subir PDF
                        <input type="file" accept="application/pdf" onChange={handleUploadSheet} hidden />
                    </label>
                </div>
            )}
        </div>
    );

    const guideTab = (
        <div className="scroll-card">
            <ClassGuide charClass={character.charClass} />
            <p style={{ marginTop: "1rem", fontSize: "0.9rem" }}>
                <Link to={`/classes?clase=${character.charClass}`}>Ver la guía completa de clases</Link>
            </p>
        </div>
    );

    const tabs = [
        { id: "general", label: "General", icon: "👤", content: generalTab },
        { id: "stats", label: "Atributos", icon: "💪", content: statsTab },
        { id: "combat", label: "Combate", icon: "⚔", content: combatTab },
        { id: "inventory", label: "Inventario", icon: "🎒", content: inventoryTab },
        { id: "personality", label: "Personalidad", icon: "📖", content: personalityTab },
        { id: "spells", label: "Conjuros", icon: "✨", content: spellsTab },
        { id: "diary",       label: "Diario",      icon: "📔", content: diaryTab }, 
        { id: "guide", label: "Guía", icon: "🧭", content: guideTab },
        { id: "sheet", label: "Hoja PDF", icon: "📜", content: sheetTab }
    ];

    return (
        <div className="container">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <button className="btn btn-small" onClick={() => navigate("/characters")}>← Volver</button>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <button
                        className="btn btn-gold"
                        onClick={handleDownloadFillableSheet}
                        disabled={downloadingFillable}
                        title="PDF con campos editables, para rellenar en cualquier lector"
                    >
                        {downloadingFillable ? "Generando..." : "⬇ Descargar hoja rellenable"}
                    </button>
                    <button
                        className="btn btn-gold"
                        onClick={() => window.open(`/characters/${id}/print`, "_blank")}
                    >
                        🖨 Imprimir hoja
                    </button>
                </div>
            </div>

            {error && <div className="alert">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="scroll-card">
                <div style={{ display: "flex", gap: "1.5rem", alignItems: "flex-start" }}>
                    <div style={{ flexShrink: 0, textAlign: "center" }}>
                        {character.avatar?.cloudinaryUrl ? (
                            <img
                                src={character.avatar.cloudinaryUrl}
                                alt={character.name}
                                style={{ ...portraitFrame, objectFit: "cover", background: "#fff" }}
                            />
                        ) : (
                            <div style={{
                                ...portraitFrame, background: "var(--parchment)",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                fontSize: "3rem", color: "var(--ink-faded)"
                            }}>🧙</div>
                        )}
                        <div style={{ marginTop: "0.5rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                            <label className="btn btn-small">
                                {character.avatar?.cloudinaryUrl ? "Cambiar" : "Subir avatar"}
                                <input type="file" accept="image/*" onChange={handleUploadAvatar} hidden />
                            </label>
                            <button type="button" className="btn btn-small" onClick={() => setShowPortrait(true)}>🎨 Crear retrato</button>
                            {character.avatar?.cloudinaryUrl && (
                                <button className="btn btn-small btn-danger" onClick={handleDeleteAvatar}>Eliminar</button>
                            )}
                        </div>
                        <MapSpritePicker value={character.mapSprite} onChange={img => updateField("mapSprite", img)} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <h1 style={{ fontFamily: "var(--font-display, MedievalSharp)", margin: 0 }}>{character.name}</h1>
                        {character.conditions?.length > 0 && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", margin: "0.3rem 0" }}>
                                {character.conditions.map(cid => (
                                    <button key={cid} type="button" className="btn btn-small" title="Quitar estado"
                                        onClick={() => updateField("conditions", character.conditions.filter(x => x !== cid))}>
                                        {conditionById(cid)?.icon} {conditionById(cid)?.label ?? cid} ×
                                    </button>
                                ))}
                            </div>
                        )}
                        <div style={{ marginBottom: "0.8rem" }}>
                            <span className="class-badge">{translateClass(character.charClass)}</span>{" "}
                            <span style={{ color: "var(--ink-faded)" }}>
                                {translateRace(character.race)} • Nivel {character.level}
                                {character.alignment && ` • ${translateAlignment(character.alignment)}`}
                            </span>
                        </div>
                        {character.inspiration && (
                            <span style={{
                                display: "inline-block",
                                padding: "0.2rem 0.6rem",
                                background: "var(--gold)",
                                color: "white",
                                borderRadius: "3px",
                                fontSize: "max(0.8rem, var(--fs-min))",
                                fontFamily: "var(--font-label)",
                                letterSpacing: "0.5px"
                            }}>✨ INSPIRACIÓN</span>
                        )}
                    </div>
                </div>
            </div>

            <Tabs tabs={tabs} />

            {showPortrait && (
                <PortraitEditor
                    character={character}
                    onClose={() => setShowPortrait(false)}
                    onSaved={(fresh) => { setCharacter(fresh); setShowPortrait(false); flash("Retrato guardado"); }}
                />
            )}

            {editingItem && (
                <div className="modal-overlay" onClick={() => setEditingItem(null)}>
                    <div className="modal-content" style={{ maxWidth: "500px" }} onClick={(e) => e.stopPropagation()}>
                        <button className="modal-close" onClick={() => setEditingItem(null)}>×</button>
                        <h2>Editar item</h2>
                        <p style={{ color: "var(--ink-faded)", marginBottom: "1rem" }}>
                            <strong>{editingItem.baseObject?.name}</strong>
                        </p>
                        <form onSubmit={handleSaveItemEdit}>
                            <div className="field">
                                <label>Nombre personalizado</label>
                                <input
                                    value={editingItem.customName || ""}
                                    onChange={(e) => setEditingItem({ ...editingItem, customName: e.target.value })}
                                    placeholder="Andúril, Llama del Oeste"
                                />
                            </div>
                            <div className="grid grid-2">
                                <div className="field">
                                    <label>Cantidad</label>
                                    <input type="number" min="1" value={editingItem.quantity}
                                        onChange={(e) => setEditingItem({ ...editingItem, quantity: e.target.value })} />
                                </div>
                                <div className="field">
                                    <label>Durabilidad</label>
                                    <input type="number" min="0" max="100" value={editingItem.durability ?? 100}
                                        onChange={(e) => setEditingItem({ ...editingItem, durability: e.target.value })} />
                                </div>
                            </div>
                            <div className="field">
                                <label>
                                    <input type="checkbox" checked={!!editingItem.equipped}
                                        onChange={(e) => setEditingItem({ ...editingItem, equipped: e.target.checked })}
                                        style={{ width: "auto", marginRight: "0.5rem" }} />
                                    Equipada
                                </label>
                            </div>
                            <div className="field">
                                <label>Notas</label>
                                <textarea rows="2" value={editingItem.notes || ""}
                                    onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                                    placeholder="Reforjada de los fragmentos de Narsil..." />
                            </div>
                            <div style={{ display: "flex", gap: "0.5rem" }}>
                                <button className="btn btn-primary" type="submit">Guardar</button>
                                <button type="button" className="btn" onClick={() => setEditingItem(null)}>Cancelar</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showPreview && character.characterSheet?.cloudinaryUrl && (
                <PDFPreviewModal
                    url={character.characterSheet.cloudinaryUrl}
                    filename={character.characterSheet.filename}
                    onClose={() => setShowPreview(false)}
                />
            )}
        </div>
    );
}