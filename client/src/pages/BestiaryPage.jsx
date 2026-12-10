import { useEffect, useState } from "react";
import { monstersApi } from "../api/monsters.js";
import PageIntro from "../components/layout/PageIntro.jsx";
import { campaignsApi } from "../api/campaigns.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useNameCheck } from "../hooks/useNameCheck.js";
import { monsterTypeColor } from "../utils/dndColors.js";
import { RPGBadge } from "../components/rpg/index.js";
import { monsterImage } from "../utils/monsterImage.js";
import { ENVIRONMENTS } from "../../../server/src/shared/monsterEnvironments.js";

const SIZES = ["Diminuto", "Pequeño", "Mediano", "Grande", "Enorme", "Gargantuesco"];
const TYPES = [
    "Aberración", "Bestia", "Celestial", "Constructo", "Dragón",
    "Elemental", "Hada", "Gigante", "Humanoide", "Monstruosidad",
    "Cieno", "Planta", "Muerto viviente"
];

// CR ordenado de menor a mayor para selects
const CR_OPTIONS = [
    "0", "1/8", "1/4", "1/2",
    "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
    "11", "12", "13", "14", "15", "16", "17", "18", "19", "20",
    "21", "22", "23", "24", "25", "26", "27", "28", "29", "30"
];

const ACTION_KINDS = [
    { value: "trait",     label: "Rasgo" },
    { value: "action",    label: "Acción" },
    { value: "bonus",     label: "Acción adicional" },
    { value: "reaction",  label: "Reacción" },
    { value: "legendary", label: "Acción legendaria" },
    { value: "lair",      label: "Acción de guarida" }
];

const emptyAction = { kind: "action", name: "", description: "", attackBonus: "", reach: "", damage: "", damageType: "" };

const emptyMonster = {
    name: "",
    size: "Mediano",
    type: "Humanoide",
    subtype: "",
    alignment: "Sin alineamiento",
    armorClass: 10,
    armorClassNote: "",
    hitPoints: { average: 10, roll: "" },
    speed: ["30 ft"],
    abilityScores: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
    senses: [],
    passivePerception: 10,
    languages: [],
    challengeRating: "0",
    experiencePoints: 0,
    environments: [],
    damageVulnerabilities: [],
    damageResistances: [],
    damageImmunities: [],
    conditionImmunities: [],
    actions: [],
    spellcastingNote: "",
    description: "",
    dmNotes: ""
};

/**
 * Página /bestiary
 *
 * Si el usuario no es DM, se le ofrece activar el modo DM con un solo click.
 * Si ya lo es, ve la lista de su bestiario privado, con filtros y formulario
 * de creación.
 */
export default function BestiaryPage() {
    const { user } = useAuth();
    const isDM = user?.isDM === true;

    return isDM ? <Bestiary /> : <NoDMAccess />;
}

function NoDMAccess() {
    return (
        <div className="container">
            <div className="rpg-panel" style={{ textAlign: "center", padding: "3rem 2rem" }}>
                <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>🔒</div>
                <h1>Acceso restringido</h1>
                <p style={{ color: "var(--ink-faded)", maxWidth: "480px", margin: "1rem auto" }}>
                    El bestiario está disponible únicamente para los Directores de Juego.
                    Contacta con un administrador para que te asigne el rol DM.
                </p>
            </div>
        </div>
    );
}

/* ─────────────────────────────────────────────────────────────────────
   El bestiario propiamente dicho.
   ───────────────────────────────────────────────────────────────────── */
function Bestiary() {
    const { user } = useAuth();

    const [monsters, setMonsters] = useState([]);
    const [campaigns, setCampaigns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Filtros
    const [search, setSearch] = useState("");
    const [filterType, setFilterType] = useState("");
    const [filterSize, setFilterSize] = useState("");
    const [filterCR, setFilterCR] = useState("");
    const [filterSource, setFilterSource] = useState("");

    // Creación / edición
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(emptyMonster);
    const [editingId, setEditingId] = useState(null);

    const [selected, setSelected] = useState(null);

    const flash = (msg) => {
        setSuccess(msg);
        setTimeout(() => setSuccess(""), 2500);
    };

    const load = async () => {
        try {
            setLoading(true);
            const data = await monstersApi.list({
                search: search.trim().length >= 3 ? search.trim() : undefined,
                type: filterType || undefined,
                size: filterSize || undefined,
                cr: filterCR || undefined,
                source: filterSource || undefined
            });
            setMonsters(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const handle = setTimeout(load, 250);
        return () => clearTimeout(handle);
    }, [search, filterType, filterSize, filterCR, filterSource]);

    useEffect(() => {
        campaignsApi.list().then(setCampaigns).catch(() => {});
    }, []);

    const openCreate = () => {
        setForm(emptyMonster);
        setEditingId(null);
        setShowForm(true);
    };

    const openEdit = (monster) => {
        setForm({
            ...emptyMonster,
            ...monster,
            // El Map de skills viene como objeto plano; lo mantenemos
            // tal cual lo devuelve el backend.
            speed: monster.speed?.length ? monster.speed : ["30 ft"],
            actions: (monster.actions || []).map(a => ({
                ...emptyAction,
                ...a,
                attackBonus: a.attackBonus ?? ""
            }))
        });
        setEditingId(monster._id);
        setShowForm(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const closeForm = () => {
        setShowForm(false);
        setEditingId(null);
        setForm(emptyMonster);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Limpieza: campos numéricos vacíos pasan a undefined para que
            // Mongoose no los guarde como NaN.
            const payload = {
                ...form,
                armorClass: Number(form.armorClass) || 10,
                passivePerception: Number(form.passivePerception) || 10,
                experiencePoints: Number(form.experiencePoints) || 0,
                hitPoints: {
                    average: Number(form.hitPoints.average) || 1,
                    roll: form.hitPoints.roll
                },
                abilityScores: Object.fromEntries(
                    Object.entries(form.abilityScores).map(([k, v]) => [k, Number(v) || 10])
                ),
                actions: form.actions.map(a => ({
                    ...a,
                    attackBonus: a.attackBonus === "" ? undefined : Number(a.attackBonus)
                }))
            };

            if (editingId) {
                await monstersApi.update(editingId, payload);
                flash("Monstruo actualizado");
            } else {
                await monstersApi.create(payload);
                flash("Monstruo creado");
            }
            closeForm();
            load();
        } catch (err) {
            setError(err.message);
        }
    };

    const handleDelete = async (monster) => {
        if (!confirm(`¿Eliminar "${monster.name}" de tu bestiario?`)) return;
        try {
            await monstersApi.remove(monster._id);
            flash("Monstruo eliminado");
            load();
        } catch (err) {
            setError(err.message);
        }
    };

    const handleClone = async (monster) => {
        if (!confirm(`Los monstruos del SRD no se pueden editar directamente.\n\n¿Quieres clonar "${monster.name}" a tu bestiario privado para poder personalizarlo?`)) return;
        try {
            const clone = await monstersApi.clone(monster._id);
            flash(`"${clone.name}" añadido a tu bestiario`);
            load();
        } catch (err) {
            setError(err.message);
        }
    };

    const handleAddToCampaign = async (monsterId, campaignId) => {
        try {
            await campaignsApi.addMonster(campaignId, monsterId);
            flash("Monstruo añadido al pool de la campaña");
        } catch (err) {
            setError(err.message);
        }
    };

    /* ─── Helpers para los arrays "lista de strings" (speed, idiomas, etc.) ─── */
    const updateStringList = (field, idx, value) => {
        setForm(prev => {
            const list = [...(prev[field] || [])];
            list[idx] = value;
            return { ...prev, [field]: list };
        });
    };
    const addToStringList = (field) => {
        setForm(prev => ({ ...prev, [field]: [...(prev[field] || []), ""] }));
    };
    const removeFromStringList = (field, idx) => {
        setForm(prev => ({
            ...prev,
            [field]: (prev[field] || []).filter((_, i) => i !== idx)
        }));
    };

    /* ─── Helpers para acciones ─── */
    const addAction = () => {
        setForm(prev => ({ ...prev, actions: [...prev.actions, { ...emptyAction }] }));
    };
    const updateAction = (idx, field, value) => {
        setForm(prev => {
            const actions = [...prev.actions];
            actions[idx] = { ...actions[idx], [field]: value };
            return { ...prev, actions };
        });
    };
    const removeAction = (idx) => {
        setForm(prev => ({ ...prev, actions: prev.actions.filter((_, i) => i !== idx) }));
    };

    return (
        <div className="container">
            <PageIntro pageKey="bestiary" text="Tu colección de monstruos como Director de Juego. Consulta las criaturas del SRD, crea las tuyas propias y añádelas al pool de tus campañas para usarlas en sesiones." />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
                <div>
                    <h1 className="rpg-page__title" style={{ margin: 0 }}>🐲 Bestiario</h1>
                    <p style={{ color: "var(--ink-faded)", margin: "0.2rem 0 0", fontSize: "0.9rem" }}>
                        Tu colección privada de monstruos. {monsters.length} {monsters.length === 1 ? "criatura" : "criaturas"} registradas.
                    </p>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    {!showForm && (
                        <button className="btn btn-primary" onClick={openCreate}>+ Nuevo monstruo</button>
                    )}
                </div>
            </div>

            {error && <div className="alert" onClick={() => setError("")} style={{ cursor: "pointer" }}>{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            {/* Formulario de creación / edición */}
            {showForm && (
                <MonsterForm
                    form={form}
                    setForm={setForm}
                    editingId={editingId}
                    onSubmit={handleSubmit}
                    onCancel={closeForm}
                    helpers={{ updateStringList, addToStringList, removeFromStringList, addAction, updateAction, removeAction }}
                    onImageUploaded={(image) => setForm(prev => ({ ...prev, image: image ?? undefined }))}
                />
            )}

            {/* Filtros */}
            <form className="scroll-card filters-bar" onSubmit={(e) => e.preventDefault()}>
                <div className="grid" style={{ gap: "1rem" }}>
                    <div className="field field--search" style={{ marginBottom: 0 }}>
                        <label>Buscar</label>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Nombre del monstruo... (mín. 3 caracteres)"
                        />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
    <label>Origen</label>
    <select value={filterSource} onChange={(e) => setFilterSource(e.target.value)}>
        <option value="">Todos</option>
        <option value="mine">Mis monstruos</option>
        <option value="public">Catálogo SRD</option>
    </select>
</div>
                    <div className="field" style={{ marginBottom: 0 }}>
                        <label>Tipo</label>
                        <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                            <option value="">Todos</option>
                            {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                        <label>Tamaño</label>
                        <select value={filterSize} onChange={(e) => setFilterSize(e.target.value)}>
                            <option value="">Todos</option>
                            {SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                        <label>CR</label>
                        <select value={filterCR} onChange={(e) => setFilterCR(e.target.value)}>
                            <option value="">Cualquiera</option>
                            {CR_OPTIONS.map(cr => <option key={cr} value={cr}>{cr}</option>)}
                        </select>
                    </div>
                    
                </div>
            </form>

            {/* Listado */}
            {loading ? (
                <div className="loading">Convocando criaturas...</div>
            ) : monsters.length === 0 ? (
                <div className="rpg-panel" style={{ textAlign: "center", padding: "2.5rem 2rem" }}>
                    <div style={{ fontSize: "3rem", marginBottom: "0.75rem" }}>🐲</div>
                    <p style={{ color: "var(--ink-faded)", margin: 0 }}>
                        {search || filterType || filterSize || filterCR
                            ? "No hay monstruos que coincidan con tu búsqueda."
                            : "Tu bestiario está vacío. Crea tu primer monstruo con \"+ Nuevo monstruo\"."}
                    </p>
                </div>
            ) : (
                <>
                    <div className="grid grid-2">
                        {monsters.map(m => (
                            <MonsterCard
                                key={m._id}
                                monster={m}
                                onClick={() => setSelected(m)}
                            />
                        ))}
                    </div>
                    {selected && (
                        <MonsterDetailModal
                            monster={selected}
                            campaigns={campaigns}
                            isAdmin={user?.role === "admin"}
                            onClose={() => setSelected(null)}
                            onEdit={() => { setSelected(null); openEdit(selected); }}
                            onDelete={() => { setSelected(null); handleDelete(selected); }}
                            onClone={() => { setSelected(null); handleClone(selected); }}
                            onAddToCampaign={(cid) => { handleAddToCampaign(selected._id, cid); }}
                        />
                    )}
                </>
            )}
        </div>
    );
}

/* ─────────────────────────────────────────────────────────────────────
   Tarjeta de monstruo (compacta, abre modal al clicar).
   ───────────────────────────────────────────────────────────────────── */
function MonsterCard({ monster, onClick }) {
    const { color, bg } = monsterTypeColor(monster.type);
    const hp = typeof monster.hitPoints === "object" ? monster.hitPoints?.average : monster.hitPoints;
    return (
        <div className="scroll-card" style={{ padding: "0.85rem 1.25rem", marginBottom: 0, minWidth: 0, width: "100%", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }} onClick={onClick}>
            {monsterImage(monster) && (
                <img src={monsterImage(monster)} alt="" loading="lazy"
                    style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 2, border: "1px solid var(--ink-faded)", flexShrink: 0 }} />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{ margin: "0 0 0.3rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{monster.name}</h3>
                <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
                    <span className="badge-tag" style={{ background: bg, color, border: `1px solid ${color}40` }}>{monster.type}</span>
                    <RPGBadge variant="danger" small>CR {monster.challengeRating}</RPGBadge>
                    {hp                 && <span className="card-stat">❤ {hp}</span>}
                    {monster.armorClass && <span className="card-stat">🛡 {Number(monster.armorClass) || monster.armorClass}</span>}
                </div>
            </div>
            <span style={{ color: "var(--gold)", flexShrink: 0, fontSize: "1rem" }}>👁</span>
        </div>
    );
}

/* ─────────────────────────────────────────────────────────────────────
   Modal de detalle de monstruo.
   ───────────────────────────────────────────────────────────────────── */
function MonsterDetailModal({ monster, campaigns, isAdmin, onClose, onEdit, onDelete, onClone, onAddToCampaign }) {
    const [selectedCampaign, setSelectedCampaign] = useState("");

    const abil = (key) => {
        const v = monster.abilityScores?.[key] ?? 10;
        const mod = Math.floor((v - 10) / 2);
        return `${v} (${mod >= 0 ? "+" : ""}${mod})`;
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div
                className="scroll-card"
                style={{ maxWidth: 540, width: "92%", padding: "1.5rem" }}
                onClick={e => e.stopPropagation()}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem" }}>
                    <h2 style={{ margin: 0 }}>{monster.name}</h2>
                    <button className="btn btn-small" onClick={onClose}>✕</button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center", fontSize: "max(0.85rem, var(--fs-min))", marginBottom: "1rem" }}>
                    <span className="badge-tag">{monster.size}</span>
                    {(() => {
                        const { color, bg } = monsterTypeColor(monster.type);
                        return (
                            <span className="badge-tag" style={{ background: bg, color, border: `1px solid ${color}40` }}>
                                {monster.type}{monster.subtype ? ` (${monster.subtype})` : ""}
                            </span>
                        );
                    })()}
                    <RPGBadge variant="danger" small>CR {monster.challengeRating}</RPGBadge>
                    <span>·</span>
                    <span style={{ color: "var(--ink-faded)" }}>{monster.alignment}</span>
                    {monster.isPublic && (
                        <RPGBadge variant="magic" small>SRD</RPGBadge>
                    )}
                </div>

                {monsterImage(monster) && (
                    <img
                        src={monsterImage(monster)}
                        alt={monster.name}
                        style={{ maxHeight: "160px", borderRadius: "2px", border: "1px solid var(--ink-faded)", marginBottom: "1rem", display: "block" }}
                    />
                )}

                {/* Defensas */}
                <div style={{ margin: "1rem 0", fontSize: "0.9rem", lineHeight: 1.6 }}>
                    <div><strong>Clase de armadura:</strong> {monster.armorClass}{monster.armorClassNote && ` (${monster.armorClassNote})`}</div>
                    <div>
                        <strong>Puntos de golpe:</strong> {monster.hitPoints?.average}
                        {monster.hitPoints?.roll && ` (${monster.hitPoints.roll})`}
                    </div>
                    <div><strong>Velocidad:</strong> {(monster.speed || []).join(", ") || "—"}</div>
                </div>

                {/* Atributos en grid */}
                <div className="rpg-panel rpg-panel--stone" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.4rem", margin: "1rem 0", padding: "0.8rem", fontSize: "max(0.85rem, var(--fs-min))", textAlign: "center" }}>
                    {["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"].map(k => (
                        <div key={k}>
                            <div style={{ fontFamily: "var(--font-label)", fontSize: "max(0.7rem, var(--fs-min))", color: "var(--ink-faded)", textTransform: "uppercase" }}>{k.slice(0, 3)}</div>
                            <div className="rpg-number" style={{ fontWeight: 700, color: "var(--gold)" }}>{abil(k)}</div>
                        </div>
                    ))}
                </div>

                {/* Sentidos e idiomas */}
                <div style={{ fontSize: "max(0.85rem, var(--fs-min))", lineHeight: 1.6 }}>
                    {(monster.senses || []).length > 0 && (
                        <div><strong>Sentidos:</strong> {monster.senses.join(", ")}, Percepción pasiva {monster.passivePerception}</div>
                    )}
                    {(monster.languages || []).length > 0 && (
                        <div><strong>Idiomas:</strong> {monster.languages.join(", ")}</div>
                    )}
                    {(monster.damageResistances || []).length > 0 && (
                        <div><strong>Resistencias:</strong> {monster.damageResistances.join(", ")}</div>
                    )}
                    {(monster.damageImmunities || []).length > 0 && (
                        <div><strong>Inmunidades:</strong> {monster.damageImmunities.join(", ")}</div>
                    )}
                    {(monster.conditionImmunities || []).length > 0 && (
                        <div><strong>Inmunidad a condiciones:</strong> {monster.conditionImmunities.join(", ")}</div>
                    )}
                </div>

                {/* Acciones agrupadas por tipo */}
                {(monster.actions || []).length > 0 && (
                    <ActionsGroup actions={monster.actions} />
                )}

                {monster.spellcastingNote && (
                    <div className="rpg-panel rpg-panel--magic" style={{ marginTop: "1rem", padding: "0.8rem", fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>
                        <strong>✨ Lanzamiento de conjuros:</strong> {monster.spellcastingNote}
                    </div>
                )}

                {monster.description && (
                    <div style={{ marginTop: "1rem", fontStyle: "italic", whiteSpace: "pre-wrap" }}>{monster.description}</div>
                )}

                {monster.dmNotes && (
                    <div className="rpg-panel rpg-panel--danger" style={{ marginTop: "1rem", padding: "0.8rem", fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>
                        <strong>📝 Notas del DM:</strong>
                        <br />
                        {monster.dmNotes}
                    </div>
                )}

                {/* Botones de acción */}
                <div style={{ display: "flex", gap: "0.4rem", marginTop: "1rem", flexWrap: "wrap", alignItems: "center" }}>
                    {monster.isPublic && !isAdmin ? (
                        <button className="btn btn-small" onClick={onClone}>
                            📋 Clonar para editar
                        </button>
                    ) : (
                        <>
                            <button className="btn btn-small" onClick={onEdit}>Editar</button>
                            <button className="btn btn-small btn-danger" onClick={onDelete}>Eliminar</button>
                        </>
                    )}
                    {campaigns.length > 0 && (
                        <div style={{ display: "flex", gap: "0.3rem", alignItems: "center", marginLeft: "auto" }}>
                            <select
                                value={selectedCampaign}
                                onChange={e => setSelectedCampaign(e.target.value)}
                            >
                                <option value="">Añadir a campaña…</option>
                                {campaigns.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                            </select>
                            <button
                                className="btn btn-small btn-gold"
                                disabled={!selectedCampaign}
                                onClick={() => { onAddToCampaign(selectedCampaign); setSelectedCampaign(""); }}
                            >
                                ＋
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function ActionsGroup({ actions }) {
    const grouped = {};
    for (const a of actions) {
        const key = a.kind || "action";
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(a);
    }
    const order = ["trait", "action", "bonus", "reaction", "legendary", "lair"];
    const titles = {
        trait: "Rasgos",
        action: "Acciones",
        bonus: "Acciones adicionales",
        reaction: "Reacciones",
        legendary: "Acciones legendarias",
        lair: "Acciones de guarida"
    };

    return (
        <>
            {order.filter(k => grouped[k]).map(k => (
                <div key={k} style={{ marginTop: "1rem" }}>
                    <h4 style={{ borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem", marginBottom: "0.4rem" }}>
                        {titles[k]}
                    </h4>
                    {grouped[k].map(a => (
                        <div key={a._id} style={{ marginBottom: "0.6rem", fontSize: "0.9rem" }}>
                            <strong>{a.name}.</strong>{" "}
                            {(a.attackBonus !== undefined && a.attackBonus !== null && a.attackBonus !== "") && (
                                <em>Ataque cuerpo a cuerpo o a distancia con arma: {a.attackBonus >= 0 ? "+" : ""}{a.attackBonus} al golpe{a.reach && `, alcance ${a.reach}`}. Impacto: {a.damage}{a.damageType ? ` de daño ${a.damageType}` : ""}.</em>
                            )}{" "}
                            <span style={{ whiteSpace: "pre-wrap" }}>{a.description}</span>
                        </div>
                    ))}
                </div>
            ))}
        </>
    );
}

/* ─────────────────────────────────────────────────────────────────────
   Formulario de creación / edición. Es grande, lo extraigo en componente
   propio para no inflar la página principal.
   ───────────────────────────────────────────────────────────────────── */
function MonsterForm({ form, setForm, editingId, onSubmit, onCancel, helpers, onImageUploaded }) {
    const { updateStringList, addToStringList, removeFromStringList, addAction, updateAction, removeAction } = helpers;
    const { nameError, nameChecking } = useNameCheck(monstersApi.checkName, form.name, editingId);
    const [imgLoading, setImgLoading] = useState(false);

    useEffect(() => {
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = ""; };
    }, []);

    const handleImageChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file || !editingId) return;
        setImgLoading(true);
        try {
            const { image } = await monstersApi.uploadImage(editingId, file);
            onImageUploaded(image);
        } catch (err) {
            alert(err.message);
        } finally {
            setImgLoading(false);
            e.target.value = "";
        }
    };

    const handleImageDelete = async () => {
        if (!editingId || !confirm("¿Eliminar la imagen de este monstruo?")) return;
        setImgLoading(true);
        try {
            await monstersApi.deleteImage(editingId);
            onImageUploaded(null);
        } catch (err) {
            alert(err.message);
        } finally {
            setImgLoading(false);
        }
    };

    return (
        <div className="modal-overlay modal-overlay--form" onClick={onCancel}>
        <div className="modal-content--form" onClick={(e) => e.stopPropagation()}>
        <div className="scroll-card">
            <h2>{editingId ? "Editar monstruo" : "Forjar nuevo monstruo"}</h2>
            <form id="monster-form" onSubmit={onSubmit}>
                {/* Identidad básica */}
                <div className="grid grid-2">
                    <div className="field">
                        <label>Nombre</label>
                        <input
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            style={nameError ? { borderColor: "var(--blood-dark)" } : undefined}
                        />
                        {nameChecking && <p className="field-hint field-hint--checking">Comprobando...</p>}
                        {nameError && <p className="field-hint field-hint--error">{nameError}</p>}
                    </div>
                    <div className="field">
                        <label>Subtipo (opcional)</label>
                        <input value={form.subtype} onChange={(e) => setForm({ ...form, subtype: e.target.value })} placeholder="elfo, demonio..." />
                    </div>
                    <div className="field">
                        <label>Tamaño</label>
                        <select value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })}>
                            {SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div className="field">
                        <label>Tipo</label>
                        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                            {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </div>
                    <div className="field">
                        <label>Alineamiento</label>
                        <input value={form.alignment} onChange={(e) => setForm({ ...form, alignment: e.target.value })} />
                    </div>
                    <div className="field">
                        <label>CR</label>
                        <select value={form.challengeRating} onChange={(e) => setForm({ ...form, challengeRating: e.target.value })}>
                            {CR_OPTIONS.map(cr => <option key={cr} value={cr}>{cr}</option>)}
                        </select>
                    </div>
                </div>

                {/* Entornos */}
                <div className="field" style={{ marginTop: "0.6rem" }}>
                    <label>Entornos donde suele aparecer (para sugerir encuentros)</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem 0.9rem" }}>
                        {ENVIRONMENTS.map(env => {
                            const on = (form.environments || []).includes(env.id);
                            return (
                                <label key={env.id} style={{ display: "flex", alignItems: "center", gap: "0.3rem", fontWeight: "normal" }}>
                                    <input
                                        type="checkbox"
                                        checked={on}
                                        onChange={() => setForm({
                                            ...form,
                                            environments: on
                                                ? form.environments.filter(x => x !== env.id)
                                                : [...(form.environments || []), env.id]
                                        })}
                                    />
                                    {env.name}
                                </label>
                            );
                        })}
                    </div>
                </div>

                {/* Defensas */}
                <h3 style={{ marginTop: "1rem", borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem" }}>Defensas</h3>
                <div className="grid grid-2">
                    <div className="field">
                        <label>Clase de armadura</label>
                        <input type="number" value={form.armorClass} onChange={(e) => setForm({ ...form, armorClass: e.target.value })} />
                    </div>
                    <div className="field">
                        <label>Nota de armadura (opcional)</label>
                        <input value={form.armorClassNote} onChange={(e) => setForm({ ...form, armorClassNote: e.target.value })} placeholder="armadura natural" />
                    </div>
                    <div className="field">
                        <label>PG (media)</label>
                        <input type="number" value={form.hitPoints.average} onChange={(e) => setForm({ ...form, hitPoints: { ...form.hitPoints, average: e.target.value } })} />
                    </div>
                    <div className="field">
                        <label>PG (fórmula, opcional)</label>
                        <input value={form.hitPoints.roll} onChange={(e) => setForm({ ...form, hitPoints: { ...form.hitPoints, roll: e.target.value } })} placeholder="2d8+2" />
                    </div>
                </div>

                {/* Velocidad (lista de strings) */}
                <StringListField label="Velocidad" field="speed" form={form} updateStringList={updateStringList} addToStringList={addToStringList} removeFromStringList={removeFromStringList} placeholder="30 ft, vuelo 60 ft..." />

                {/* Atributos */}
                <h3 style={{ marginTop: "1rem", borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem" }}>Atributos</h3>
                <div className="stats-grid">
                    {["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"].map(k => (
                        <div key={k} className="stat">
                            <div className="stat__label">{k.slice(0, 3)}</div>
                            <input
                                type="number"
                                value={form.abilityScores[k]}
                                onChange={(e) => setForm({ ...form, abilityScores: { ...form.abilityScores, [k]: e.target.value } })}
                                style={{ textAlign: "center", padding: "0.3rem", fontSize: "1.1rem", fontWeight: "bold" }}
                            />
                        </div>
                    ))}
                </div>

                {/* Sentidos, idiomas, percepción */}
                <h3 style={{ marginTop: "1rem", borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem" }}>Sentidos e idiomas</h3>
                <StringListField label="Sentidos" field="senses" form={form} updateStringList={updateStringList} addToStringList={addToStringList} removeFromStringList={removeFromStringList} placeholder="visión en la oscuridad 60 ft..." />
                <div className="field">
                    <label>Percepción pasiva</label>
                    <input type="number" value={form.passivePerception} onChange={(e) => setForm({ ...form, passivePerception: e.target.value })} />
                </div>
                <StringListField label="Idiomas" field="languages" form={form} updateStringList={updateStringList} addToStringList={addToStringList} removeFromStringList={removeFromStringList} placeholder="Común, Élfico..." />

                {/* Resistencias/inmunidades */}
                <h3 style={{ marginTop: "1rem", borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem" }}>Resistencias e inmunidades</h3>
                <StringListField label="Vulnerabilidades al daño" field="damageVulnerabilities" form={form} updateStringList={updateStringList} addToStringList={addToStringList} removeFromStringList={removeFromStringList} placeholder="fuego..." />
                <StringListField label="Resistencias al daño" field="damageResistances" form={form} updateStringList={updateStringList} addToStringList={addToStringList} removeFromStringList={removeFromStringList} placeholder="contundente no mágico..." />
                <StringListField label="Inmunidades al daño" field="damageImmunities" form={form} updateStringList={updateStringList} addToStringList={addToStringList} removeFromStringList={removeFromStringList} placeholder="veneno..." />
                <StringListField label="Inmunidad a condiciones" field="conditionImmunities" form={form} updateStringList={updateStringList} addToStringList={addToStringList} removeFromStringList={removeFromStringList} placeholder="envenenado, paralizado..." />

                {/* Acciones */}
                <h3 style={{ marginTop: "1rem", borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem" }}>Acciones, rasgos y reacciones</h3>
                {form.actions.map((a, idx) => (
                    <div key={idx} style={{ border: "1px dashed var(--parchment-shadow)", borderRadius: "3px", padding: "0.8rem", marginBottom: "0.6rem", background: "rgba(255,255,255,0.1)" }}>
                        <div className="grid grid-2">
                            <div className="field">
                                <label>Tipo</label>
                                <select value={a.kind} onChange={(e) => updateAction(idx, "kind", e.target.value)}>
                                    {ACTION_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
                                </select>
                            </div>
                            <div className="field">
                                <label>Nombre</label>
                                <input required value={a.name} onChange={(e) => updateAction(idx, "name", e.target.value)} />
                            </div>
                        </div>
                        <div className="grid grid-2">
                            <div className="field">
                                <label>Bono de ataque (opcional)</label>
                                <input type="number" value={a.attackBonus} onChange={(e) => updateAction(idx, "attackBonus", e.target.value)} />
                            </div>
                            <div className="field">
                                <label>Alcance (opcional)</label>
                                <input value={a.reach} onChange={(e) => updateAction(idx, "reach", e.target.value)} placeholder="5 ft" />
                            </div>
                            <div className="field">
                                <label>Daño (opcional)</label>
                                <input value={a.damage} onChange={(e) => updateAction(idx, "damage", e.target.value)} placeholder="1d8+3" />
                            </div>
                            <div className="field">
                                <label>Tipo de daño (opcional)</label>
                                <input value={a.damageType} onChange={(e) => updateAction(idx, "damageType", e.target.value)} placeholder="cortante" />
                            </div>
                        </div>
                        <div className="field">
                            <label>Descripción</label>
                            <textarea rows="3" value={a.description} onChange={(e) => updateAction(idx, "description", e.target.value)} />
                        </div>
                        <button type="button" className="btn btn-small btn-danger" onClick={() => removeAction(idx)}>Eliminar acción</button>
                    </div>
                ))}
                <button type="button" className="btn btn-small" onClick={addAction}>+ Añadir acción / rasgo / reacción</button>

                {/* Conjuros */}
                <h3 style={{ marginTop: "1rem", borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem" }}>Lanzamiento de conjuros (opcional)</h3>
                <div className="field">
                    <label>Notas de conjuros</label>
                    <textarea
                        rows="3"
                        value={form.spellcastingNote}
                        onChange={(e) => setForm({ ...form, spellcastingNote: e.target.value })}
                        placeholder="El monstruo es un lanzador de nivel 5. Su CD de salvación de hechizos es 14, bono de ataque +6. Tiene los siguientes hechizos preparados..."
                    />
                </div>

                {/* Lore y notas */}
                <h3 style={{ marginTop: "1rem", borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem" }}>Lore y notas</h3>
                <div className="field">
                    <label>Descripción (visible)</label>
                    <textarea rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Historia, costumbres, descripción visual..." />
                </div>
                <div className="field">
                    <label>📝 Notas del DM (privadas)</label>
                    <textarea rows="3" value={form.dmNotes} onChange={(e) => setForm({ ...form, dmNotes: e.target.value })} placeholder="Trucos, sorpresas para la mesa, ganchos narrativos..." />
                </div>

                {editingId && (
                    <div className="field" style={{ marginTop: "1rem" }}>
                        <label>Imagen del monstruo</label>
                        {form.image?.cloudinaryUrl && (
                            <div style={{ marginBottom: "0.5rem" }}>
                                <img src={form.image.cloudinaryUrl} alt="Imagen del monstruo" style={{ maxHeight: "180px", border: "2px solid var(--ink)", borderRadius: "2px" }} />
                            </div>
                        )}
                        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                            <label className="btn btn-small" style={{ cursor: "pointer" }}>
                                {imgLoading ? "Subiendo..." : form.image?.cloudinaryUrl ? "Cambiar imagen" : "Subir imagen"}
                                <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleImageChange} disabled={imgLoading} />
                            </label>
                            {form.image?.cloudinaryUrl && (
                                <button type="button" className="btn btn-small btn-danger" onClick={handleImageDelete} disabled={imgLoading}>
                                    Eliminar imagen
                                </button>
                            )}
                        </div>
                    </div>
                )}

            </form>
        </div>

        <div className="modal-form-footer">
            <button type="submit" form="monster-form" className="btn btn-primary" disabled={!!nameError}>
                {editingId ? "Guardar cambios" : "Crear monstruo"}
            </button>
            <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
        </div>
        </div>
        </div>
    );
}

/**
 * Lista editable de strings (velocidades, idiomas, sentidos, etc.).
 * Cada item es un input con un botón ✕ y al final hay un botón "+".
 */
function StringListField({ label, field, form, updateStringList, addToStringList, removeFromStringList, placeholder }) {
    const items = form[field] || [];
    return (
        <div className="field">
            <label>{label}</label>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                {items.map((item, idx) => (
                    <div key={idx} style={{ display: "flex", gap: "0.4rem" }}>
                        <input
                            value={item}
                            onChange={(e) => updateStringList(field, idx, e.target.value)}
                            placeholder={placeholder}
                            style={{ flex: 1 }}
                        />
                        <button
                            type="button"
                            className="btn btn-small btn-danger"
                            onClick={() => removeFromStringList(field, idx)}
                            title="Eliminar"
                        >
                            ✕
                        </button>
                    </div>
                ))}
                <button type="button" className="btn btn-small" onClick={() => addToStringList(field)} style={{ alignSelf: "flex-start" }}>
                    + Añadir
                </button>
            </div>
        </div>
    );
}
