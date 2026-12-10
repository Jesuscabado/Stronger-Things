import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { campaignsApi, charactersSearchApi, playerCampaignsApi } from "../api/campaigns.js";
import { charactersApi } from "../api/characters.js";
import PageIntro from "../components/layout/PageIntro.jsx";
import { monstersApi } from "../api/monsters.js";
import { mapsApi } from "../api/maps.js";
import { useAuth } from "../context/AuthContext.jsx";
import { campaignColor, monsterTypeColor } from "../utils/dndColors.js";
import { RPGBadge } from "../components/rpg/index.js";
import { obstacleCells } from "../../../server/src/shared/mapProps.js";
import { useTheme } from "../context/ThemeContext.jsx";
import MonsterSuggestPanel from "../components/campaigns/MonsterSuggestPanel.jsx";
import { monsterImage } from "../utils/monsterImage.js";

// ─── Iconos SVG ──────────────────────────────────────────────────────────────

const IconEdit = ({ size = 14 }) => (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11.5 2.5a1.414 1.414 0 0 1 2 2L5 13H3v-2L11.5 2.5z" />
    </svg>
);

// ─── Constantes ───────────────────────────────────────────────────────────────

const STATUS_LABEL = { planning: "Planificando", active: "En curso", paused: "En pausa", completed: "Completada" };
const STATUS_VARIANT = { planning: "magic", active: "success", paused: "default", completed: "danger" };

const StatusBadge = ({ status }) => (
    <RPGBadge variant={STATUS_VARIANT[status]} small>{STATUS_LABEL[status]}</RPGBadge>
);

const LOG_KIND_LABEL = { diary: "Diario", note: "Nota", encounter: "Encuentro" };
const LOG_KIND_ICON  = { diary: "📖", note: "📝", encounter: "⚔️" };

// ─── Página raíz ─────────────────────────────────────────────────────────────

const canUseCampaigns = (u) => u?.role === "admin" || (u?.features ?? []).includes("campaigns");

export default function CampaignsPage() {
    useTheme(); // repinta al cambiar de modo: los colores de campaña dependen de él
    const { user } = useAuth();
    if (!canUseCampaigns(user)) return <CampaignsLocked />;
    if (!user?.isDM) return <PlayerCampaigns />;
    return <Campaigns />;
}

function CampaignsLocked() {
    return (
        <div className="container">
            <div className="scroll-card" style={{ textAlign: "center", padding: "3rem 2rem" }}>
                <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>🔒</div>
                <h1>Acceso restringido</h1>
                <p style={{ color: "var(--ink-faded)", maxWidth: "480px", margin: "1rem auto" }}>
                    Las campañas aún no están disponibles para tu cuenta.
                    Contacta con un administrador para que te habilite el acceso.
                </p>
            </div>
        </div>
    );
}

// ─── Vista de jugador ─────────────────────────────────────────────────────────
// Vista de sólo lectura para aventureros: campañas en las que participan,
// con sus sesiones, bitácora, notas compartidas por el DM y encuestas de
// disponibilidad en las que pueden votar con sus personajes.

function PlayerCampaigns() {
    const [campaigns, setCampaigns] = useState([]);
    const [loading, setLoading]     = useState(true);
    const [error, setError]         = useState("");
    const [success, setSuccess]     = useState("");
    const [selectedId, setSelectedId] = useState(null);

    const flash = (msg) => { setSuccess(msg); setTimeout(() => setSuccess(""), 2500); };

    const load = async () => {
        try {
            setLoading(true);
            setCampaigns(await playerCampaignsApi.list());
        } catch (e) { setError(e.message); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); }, []);

    const reload = async (id) => {
        try {
            const updated = await playerCampaignsApi.get(id);
            setCampaigns(prev => prev.map(c => c._id === id ? updated : c));
        } catch (e) { setError(e.message); }
    };

    const selected = campaigns.find(c => c._id === selectedId) || null;
    const colorIdx = Object.fromEntries(
        [...campaigns].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).map((c, i) => [c._id, i])
    );

    return (
        <div className="container">
            <PageIntro pageKey="campaigns-player" text="Aquí puedes consultar las campañas en las que participas: sesiones jugadas, bitácora, notas que comparte tu DM y encuestas de disponibilidad." />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
                <h1 className="rpg-page__title" style={{ margin: 0 }}>🗺️ Mis campañas</h1>
            </div>

            {error   && <div className="alert" style={{ cursor: "pointer" }} onClick={() => setError("")}>{error}</div>}
            {success && <div className="alert-success" style={{ marginBottom: "1rem", padding: "0.75rem 1rem", borderRadius: "4px" }}>{success}</div>}

            {loading ? (
                <p style={{ color: "var(--ink-faded)" }}>Cargando campañas…</p>
            ) : selected ? (
                <PlayerCampaignDetail
                    campaign={selected}
                    colorIndex={colorIdx[selected._id] ?? 0}
                    onClose={() => setSelectedId(null)}
                    onChanged={() => reload(selected._id)}
                    onError={setError}
                    onFlash={flash}
                />
            ) : campaigns.length === 0 ? (
                <div className="rpg-panel" style={{ textAlign: "center", padding: "2.5rem 2rem" }}>
                    <div style={{ fontSize: "3rem", marginBottom: "0.75rem" }}>🗺️</div>
                    <p style={{ color: "var(--ink-faded)", margin: 0 }}>
                        Todavía no participas en ninguna campaña. Pide a tu Director de Juego que añada a uno de tus personajes como aventurero.
                    </p>
                </div>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "0.8rem" }}>
                    {campaigns.map(c => {
                        const { color } = campaignColor(colorIdx[c._id] ?? 0);
                        return (
                            <div
                                key={c._id}
                                className="scroll-card"
                                style={{ padding: "1rem", borderTop: `4px solid ${color}`, cursor: "pointer" }}
                                onClick={() => setSelectedId(c._id)}
                            >
                                <h3 style={{ margin: 0, color }}>{c.name}</h3>
                                <div style={{ marginTop: "0.3rem" }}><StatusBadge status={c.status} /></div>
                                {c.description && <p style={{ margin: "0.35rem 0 0", fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>{c.description}</p>}
                                <p style={{ margin: "0.6rem 0 0", fontSize: "max(0.78rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                                    {c.sessions?.length || 0} sesión{c.sessions?.length !== 1 ? "es" : ""} · {c.participants?.length || 0} aventurero{c.participants?.length !== 1 ? "s" : ""}
                                </p>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function PlayerCampaignDetail({ campaign, colorIndex, onClose, onChanged, onError, onFlash }) {
    const { color, bg } = campaignColor(colorIndex);
    const [tab, setTab] = useState("dashboard");
    const [selectedSession, setSelectedSession] = useState(null);
    const [myCharacters, setMyCharacters] = useState([]);

    useEffect(() => { charactersApi.list().then(setMyCharacters).catch(() => {}); }, []);

    const myCharIds = new Set(myCharacters.map(c => c._id.toString()));
    const myParticipants = (campaign.participants || []).filter(p => myCharIds.has((p.character?._id || p.character)?.toString()));

    const sessions = [...(campaign.sessions || [])].sort((a, b) => {
        if (a.date && b.date) return new Date(a.date) - new Date(b.date);
        return new Date(a.createdAt) - new Date(b.createdAt);
    });

    if (selectedSession) {
        return (
            <PlayerSessionView
                campaign={campaign}
                colorIndex={colorIndex}
                session={selectedSession}
                onBack={() => setSelectedSession(null)}
            />
        );
    }

    return (
        <div className="scroll-card" style={{ padding: "1.4rem", borderTop: `4px solid ${color}` }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", marginBottom: "0.75rem" }}>
                <div style={{ flex: 1, minWidth: "140px" }}>
                    <h2 style={{ margin: 0, color }}>{campaign.name}</h2>
                    <div style={{ margin: "0.2rem 0" }}><StatusBadge status={campaign.status} /></div>
                    {campaign.description && <p style={{ margin: "0.3rem 0 0", color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))" }}>{campaign.description}</p>}
                </div>
                <button className="btn btn-small" onClick={onClose}>✕</button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", borderBottom: `2px solid ${color}`, marginBottom: "1rem" }}>
                {[
                    ["dashboard", "📊 Resumen"],
                    ["sessions", "Sesiones"],
                    ["shared", "🤝 Notas compartidas"],
                    ["polls", "🗳️ Encuestas"],
                ].map(([id, label]) => (
                    <button
                        key={id}
                        className="btn btn-small"
                        style={{ borderRadius: "4px 4px 0 0", borderBottom: "none", opacity: tab === id ? 1 : 0.55, fontWeight: tab === id ? 700 : 400, background: tab === id ? bg : undefined, color: tab === id ? color : undefined }}
                        onClick={() => setTab(id)}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {tab === "dashboard" && <CampaignDashboard campaign={campaign} color={color} bg={bg} />}

            {tab === "sessions" && (
                sessions.length === 0 ? (
                    <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Tu DM aún no ha registrado sesiones en esta campaña.</p>
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "0.6rem" }}>
                        {sessions.map((s, i) => (
                            <div
                                key={s._id}
                                onClick={() => setSelectedSession(s)}
                                style={{ background: "var(--parchment)", border: `1px solid ${color}33`, borderLeft: `3px solid ${color}`, borderRadius: "4px", padding: "0.65rem 0.85rem", cursor: "pointer" }}
                            >
                                <div style={{ fontSize: "max(0.68rem, var(--fs-min))", color, fontFamily: "var(--font-label)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.15rem" }}>
                                    Sesión {i + 1}
                                </div>
                                <div style={{ fontWeight: 700, fontSize: "max(0.88rem, var(--fs-min))" }}>{s.title}</div>
                                <div style={{ fontSize: "max(0.72rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                                    {s.date ? new Date(s.date).toLocaleDateString("es-ES") + " · " : ""}
                                    {s.log?.length || 0} entrada{s.log?.length !== 1 ? "s" : ""}
                                </div>
                            </div>
                        ))}
                    </div>
                )
            )}

            {tab === "shared" && (
                (campaign.sharedNotes || []).length === 0 ? (
                    <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Tu DM no ha compartido ninguna nota todavía.</p>
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "0.6rem", alignItems: "start" }}>
                        {campaign.sharedNotes.map(note => (
                            <div key={note._id} style={{ background: "var(--parchment)", border: "1px solid var(--parchment-shadow)", borderLeft: "3px solid var(--gold-bright)", borderRadius: "4px", padding: "0.7rem 0.85rem", fontSize: "max(0.85rem, var(--fs-min))", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                                {note.content || <span style={{ color: "var(--ink-faded)" }}>(sin contenido)</span>}
                            </div>
                        ))}
                    </div>
                )
            )}

            {tab === "polls" && (
                <PlayerPollsPanel campaign={campaign} color={color} myParticipants={myParticipants} onChanged={onChanged} onError={onError} onFlash={onFlash} />
            )}
        </div>
    );
}

function PlayerSessionView({ campaign, colorIndex, session, onBack }) {
    const navigate = useNavigate();
    const [monsterPopup, setMonsterPopup] = useState(null);
    const { color: sessionColor } = campaignColor(colorIndex);

    const log = [...(session.log || [])].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const sessions = [...(campaign.sessions || [])].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const sessionIndex = sessions.findIndex(s => s._id === session._id);

    return (
        <>
        <div className="scroll-card" style={{ padding: "1.4rem", borderTop: `4px solid ${sessionColor}` }}>
            <div style={{ marginBottom: "1rem" }}>
                <button className="btn btn-small" onClick={onBack} style={{ marginBottom: "0.4rem", borderColor: sessionColor, color: sessionColor }}>← {campaign.name}</button>
                <h2 style={{ margin: 0, fontSize: "1.1rem", color: sessionColor }}>Sesión {sessionIndex + 1}: {session.title}</h2>
                {session.date && <p style={{ margin: "0.15rem 0 0", fontSize: "max(0.8rem, var(--fs-min))", color: "var(--ink-faded)" }}>{new Date(session.date).toLocaleDateString("es-ES")}</p>}
                {session.summary && <p style={{ margin: "0.4rem 0 0", fontSize: "max(0.85rem, var(--fs-min))", color: "var(--ink-faded)" }}>{session.summary}</p>}
                <button className="btn btn-primary" style={{ marginTop: "0.6rem" }}
                    onClick={() => navigate(`/campaigns/${campaign._id}/sessions/${session._id}/play`)}>
                    ⚔️ Entrar a la sala
                </button>
            </div>

            {log.length === 0 ? (
                <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem", textAlign: "center" }}>El log de esta sesión está vacío todavía.</p>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                    {log.map(entry => (
                        <div key={entry._id} style={{ borderLeft: `3px solid ${entry.kind === "diary" ? "var(--gold)" : entry.kind === "encounter" ? "var(--blood)" : "var(--parchment-shadow)"}`, paddingLeft: "0.85rem" }}>
                            <span style={{ fontSize: "max(0.72rem, var(--fs-min))", color: "var(--ink-faded)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                {LOG_KIND_ICON[entry.kind]} {LOG_KIND_LABEL[entry.kind]}
                                {" · "}
                                {new Date(entry.createdAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                            {entry.kind === "encounter" && (() => {
                                const monsters = entry.monsters?.filter(Boolean) ?? [];
                                const legacy   = entry.monster;
                                const legacyNm = entry.monsterName;
                                if (!monsters.length && !legacy && !legacyNm) return null;
                                const monsterBtn = (m) => (
                                    <span key={m._id} style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                                        <button onClick={() => setMonsterPopup(m._id)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--blood)", fontWeight: 600, fontSize: "inherit", textDecoration: "underline dotted", textUnderlineOffset: "3px" }} title="Ver stat block">
                                            ⚔️ {m.name}
                                        </button>
                                        {m.challengeRating && <span style={{ fontWeight: 400, color: "var(--ink-faded)", fontSize: "0.8em" }}>CR {m.challengeRating}</span>}
                                    </span>
                                );
                                return (
                                    <div style={{ margin: "0.15rem 0 0", fontSize: "max(0.85rem, var(--fs-min))", fontWeight: 600, display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                                        {monsters.length
                                            ? monsters.map(m => monsterBtn(m))
                                            : legacy?._id
                                                ? monsterBtn(legacy)
                                                : <span style={{ color: "var(--blood)" }}>⚔️ {legacyNm}</span>
                                        }
                                    </div>
                                );
                            })()}
                            {entry.content && <p style={{ margin: "0.2rem 0 0", fontSize: "max(0.88rem, var(--fs-min))", whiteSpace: "pre-wrap" }}>{entry.content}</p>}
                        </div>
                    ))}
                </div>
            )}
        </div>

        {monsterPopup && <MonsterStatModal monsterId={monsterPopup} onClose={() => setMonsterPopup(null)} />}
        </>
    );
}

function PlayerPollsPanel({ campaign, color, myParticipants, onChanged, onError, onFlash }) {
    const charOptions = myParticipants.map(p => ({
        id:   (p.character?._id || p.character)?.toString(),
        name: p.character?.name || p.characterName || "Personaje"
    }));
    const [votingCharId, setVotingCharId] = useState(charOptions[0]?.id || "");

    if (charOptions.length === 0) {
        return <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Necesitas tener un personaje participando en esta campaña para votar en las encuestas de disponibilidad.</p>;
    }

    const polls = [...(campaign.availabilityPolls || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (polls.length === 0) {
        return <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Tu DM no ha creado ninguna encuesta de disponibilidad todavía.</p>;
    }

    const vote = async (poll, option) => {
        try {
            await playerCampaignsApi.vote(campaign._id, poll._id, option._id, votingCharId);
            onFlash("Voto registrado");
            onChanged();
        } catch (e) { onError(e.message); }
    };

    return (
        <div>
            {charOptions.length > 1 && (
                <div style={{ marginBottom: "1rem" }}>
                    <label style={lbl}>Votar como</label>
                    <select value={votingCharId} onChange={e => setVotingCharId(e.target.value)} style={{ width: "100%", maxWidth: "260px" }}>
                        {charOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                {polls.map(poll => {
                    const totalVotes = poll.options.reduce((s, o) => s + (o.votes?.length || 0), 0);
                    const maxVotes   = Math.max(1, ...poll.options.map(o => o.votes?.length || 0));
                    return (
                        <div key={poll._id} style={{ background: "var(--parchment)", border: "1px solid var(--parchment-shadow)", borderLeft: `3px solid ${poll.status === "open" ? color : "var(--ink-faded)"}`, borderRadius: "4px", padding: "0.7rem 0.9rem" }}>
                            <div style={{ marginBottom: "0.5rem" }}>
                                <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{poll.title}</div>
                                <span style={{ fontSize: "max(0.72rem, var(--fs-min))", color: poll.status === "open" ? color : "var(--ink-faded)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                                    ● {poll.status === "open" ? "Abierta" : "Cerrada"} · {totalVotes} voto{totalVotes !== 1 ? "s" : ""}
                                </span>
                            </div>
                            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                                {poll.options.map(opt => {
                                    const votes = opt.votes || [];
                                    const votedByMe = votes.some(v => (v._id || v)?.toString() === votingCharId);
                                    return (
                                        <li key={opt._id} style={{ display: "grid", gridTemplateColumns: "100px 1fr auto", alignItems: "center", gap: "0.5rem", fontSize: "max(0.85rem, var(--fs-min))" }}>
                                            <span style={{ color: "var(--ink)" }}>{new Date(opt.date).toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}</span>
                                            <span style={{ display: "flex", alignItems: "center", gap: "0.4rem", minWidth: 0 }}>
                                                <BarTrack value={votes.length} max={maxVotes} color={color} />
                                                {votes.length > 0 && (
                                                    <span style={{ color: "var(--ink-faded)", fontSize: "max(0.74rem, var(--fs-min))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={votes.map(v => v.name).join(", ")}>
                                                        {votes.map(v => v.name).join(", ")}
                                                    </span>
                                                )}
                                            </span>
                                            {poll.status === "open" ? (
                                                <button className="btn btn-small" style={{ fontWeight: votedByMe ? 700 : 400, borderColor: votedByMe ? color : undefined, color: votedByMe ? color : undefined }} onClick={() => vote(poll, opt)}>
                                                    {votedByMe ? "✓ Tu voto" : "Votar"}
                                                </button>
                                            ) : (
                                                <span style={{ color, fontWeight: 700 }}>{votes.length}</span>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// ─── Vista principal ──────────────────────────────────────────────────────────

function Campaigns() {
    const [campaigns, setCampaigns] = useState([]);
    const [loading, setLoading]     = useState(true);
    const [error, setError]         = useState("");
    const [success, setSuccess]     = useState("");

    // Navegación: campaña seleccionada → sesión seleccionada
    const [selectedCampaign, setSelectedCampaign] = useState(null);
    const [selectedSession,  setSelectedSession]  = useState(null);
    const [expandedCard,     setExpandedCard]     = useState(null);

    // Formulario campaña
    const [showCampaignForm, setShowCampaignForm] = useState(false);
    const [campaignForm, setCampaignForm]         = useState(emptyCampaignForm());
    const [editingCampaignId, setEditingCampaignId] = useState(null);

    const flash = (msg) => { setSuccess(msg); setTimeout(() => setSuccess(""), 2500); };

    // ── Carga ────────────────────────────────────────────────────────────────

    const load = async () => {
        try {
            setLoading(true);
            setCampaigns(await campaignsApi.list());
        } catch (e) { setError(e.message); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); }, []);

    const reloadCampaign = async (id) => {
        try {
            const updated = await campaignsApi.get(id);
            setCampaigns(prev => prev.map(c => c._id === id ? updated : c));
            setSelectedCampaign(updated);
            // Si hay sesión activa, refresca también
            if (selectedSession) {
                const sess = updated.sessions?.find(s => s._id === selectedSession._id);
                setSelectedSession(sess || null);
            }
        } catch (e) { setError(e.message); }
    };

    // ── Campañas CRUD ────────────────────────────────────────────────────────

    const openCreateCampaign = () => {
        setCampaignForm(emptyCampaignForm());
        setEditingCampaignId(null);
        setShowCampaignForm(true);
    };

    const openEditCampaign = (c) => {
        setCampaignForm({ name: c.name, description: c.description || "", status: c.status, notes: c.notes || "" });
        setEditingCampaignId(c._id);
        setShowCampaignForm(true);
    };

    const submitCampaign = async (e) => {
        e.preventDefault();
        try {
            if (editingCampaignId) {
                await campaignsApi.update(editingCampaignId, campaignForm);
                flash("Campaña actualizada");
                await reloadCampaign(editingCampaignId);
            } else {
                const created = await campaignsApi.create(campaignForm);
                flash("Campaña creada");
                setCampaigns(prev => [created, ...prev]);
            }
            setShowCampaignForm(false);
            setEditingCampaignId(null);
        } catch (e) { setError(e.message); }
    };

    const deleteCampaign = async (c) => {
        if (!confirm(`¿Eliminar la campaña "${c.name}" y todas sus sesiones?`)) return;
        try {
            await campaignsApi.remove(c._id);
            flash("Campaña eliminada");
            if (selectedCampaign?._id === c._id) { setSelectedCampaign(null); setSelectedSession(null); }
            load();
        } catch (e) { setError(e.message); }
    };

    const selectCampaign = async (c) => {
        if (selectedCampaign?._id === c._id) return;
        setSelectedSession(null);
        try {
            const full = await campaignsApi.get(c._id);
            setSelectedCampaign(full);
        } catch (e) { setError(e.message); }
    };

    // ── Render ───────────────────────────────────────────────────────────────

    return (
        <div className="container">
            <PageIntro pageKey="campaigns" text="Aquí gestionas tus campañas de D&D. Crea campañas, añade sesiones con su log de eventos y gestiona los aventureros que participan en cada una." />
            {/* Cabecera */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
                <h1 className="rpg-page__title" style={{ margin: 0 }}>📜 Campañas</h1>
                <button className="btn btn-primary" onClick={openCreateCampaign}>+ Nueva campaña</button>
            </div>

            {error   && <div className="alert" style={{ cursor: "pointer" }} onClick={() => setError("")}>{error}</div>}
            {success && <div className="alert-success" style={{ marginBottom: "1rem", padding: "0.75rem 1rem", borderRadius: "4px" }}>{success}</div>}

            {loading ? (
                <p style={{ color: "var(--ink-faded)" }}>Cargando campañas…</p>
            ) : campaigns.length === 0 && !showCampaignForm ? (
                <div className="rpg-panel" style={{ textAlign: "center", padding: "2rem" }}>
                    <div style={{ fontSize: "3rem", marginBottom: "0.75rem" }}>🏰</div>
                    <p style={{ color: "var(--ink-faded)", margin: 0 }}>Aún no tienes campañas. ¡Crea la primera!</p>
                </div>
            ) : (() => {
                const colorIdx = Object.fromEntries(
                    [...campaigns]
                        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
                        .map((c, i) => [c._id, i])
                );

                const campaignForm_ = <CampaignForm
                    form={campaignForm}
                    setForm={setCampaignForm}
                    editingId={editingCampaignId}
                    onSubmit={submitCampaign}
                    onCancel={() => setShowCampaignForm(false)}
                />;

                const detailPanel = showCampaignForm
                    ? campaignForm_
                    : selectedCampaign
                        ? (selectedSession
                            ? <SessionView
                                campaign={selectedCampaign}
                                colorIndex={colorIdx[selectedCampaign._id]}
                                session={selectedSession}
                                onBack={() => setSelectedSession(null)}
                                onChanged={() => reloadCampaign(selectedCampaign._id)}
                                onError={setError}
                                onFlash={flash}
                              />
                            : <CampaignDetail
                                campaign={selectedCampaign}
                                colorIndex={colorIdx[selectedCampaign._id]}
                                onClose={() => { setSelectedCampaign(null); setSelectedSession(null); setExpandedCard(null); }}
                                onSelectSession={setSelectedSession}
                                onChanged={() => reloadCampaign(selectedCampaign._id)}
                                onError={setError}
                                onFlash={flash}
                                onEdit={() => openEditCampaign(selectedCampaign)}
                                onDelete={() => deleteCampaign(selectedCampaign)}
                              />)
                        : <div className="rpg-panel" style={{ padding: "3rem 2rem", textAlign: "center", color: "var(--ink-faded)" }}>
                            <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🗺️</div>
                            <p style={{ margin: 0 }}>Selecciona una campaña para ver sus detalles</p>
                          </div>;

                // Sin campañas aún pero abriendo el formulario de creación
                if (campaigns.length === 0) {
                    return campaignForm_;
                }

                return (
                    <div className="campaigns-layout" data-has-detail={(selectedCampaign || showCampaignForm) ? "true" : undefined}>
                        <div className="campaigns-sidebar">
                            {campaigns.map(c => (
                                <CampaignCard
                                    key={c._id}
                                    campaign={c}
                                    colorIndex={colorIdx[c._id]}
                                    isSelected={selectedCampaign?._id === c._id}
                                    expanded={expandedCard === c._id}
                                    onToggle={() => {
                                        const next = expandedCard === c._id ? null : c._id;
                                        setExpandedCard(next);
                                        if (next !== null) selectCampaign(c);
                                    }}
                                    onEdit={() => openEditCampaign(c)}
                                    onDelete={() => deleteCampaign(c)}
                                />
                            ))}
                        </div>
                        <div className="campaigns-detail">
                            {detailPanel}
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}

// ─── Tarjeta de campaña ───────────────────────────────────────────────────────

function CampaignCard({ campaign, colorIndex, isSelected, expanded, onToggle, onEdit, onDelete }) {
    const { color, bg } = campaignColor(colorIndex);
    return (
        <div className="scroll-card" style={{ padding: 0, overflow: "hidden", boxShadow: isSelected ? `0 0 0 2px ${color}` : undefined }}>
            {/* Cabecera clicable */}
            <div
                onClick={onToggle}
                style={{
                    padding: "0.9rem 1.1rem",
                    cursor: "pointer",
                    borderLeft: `4px solid ${color}`,
                    background: expanded || isSelected ? bg : undefined,
                }}
            >
                <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ fontSize: "0.95rem", color, display: "block", overflow: "hidden", textOverflow: expanded ? undefined : "ellipsis", whiteSpace: expanded ? undefined : "nowrap" }}>
                        {campaign.name}
                    </strong>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.2rem", flexWrap: "wrap" }}>
                        <p style={{ margin: 0, fontSize: "max(0.78rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                            {campaign.sessions?.length || 0} sesión{campaign.sessions?.length !== 1 ? "es" : ""}
                            {" · "}
                            {campaign.participants?.length || 0} aventurero{campaign.participants?.length !== 1 ? "s" : ""}
                        </p>
                        <StatusBadge status={campaign.status} />
                    </div>
                </div>
            </div>

            {/* Detalle expandido: solo botones de gestión */}
            {expanded && (
                <div style={{ padding: "0.6rem 1.1rem 0.75rem", borderTop: "1px dashed var(--parchment-shadow)" }}>
                    {campaign.description && (
                        <p style={{ margin: "0 0 0.6rem", fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>{campaign.description}</p>
                    )}
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                        <button className="btn btn-small" style={{ width: "fit-content" }} onClick={e => { e.stopPropagation(); onEdit(); }}><IconEdit /> Editar</button>
                        <button className="btn btn-small btn-danger" style={{ width: "fit-content" }} onClick={e => { e.stopPropagation(); onDelete(); }}>× Eliminar</button>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Formulario de campaña ────────────────────────────────────────────────────

function CampaignForm({ form, setForm, editingId, onSubmit, onCancel }) {
    const set = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
    return (
        <div className="scroll-card" style={{ marginBottom: "1.25rem", padding: "1.4rem" }}>
            <h2 style={{ marginTop: 0 }}>{editingId ? "Editar campaña" : "Nueva campaña"}</h2>
            <form onSubmit={onSubmit}>
                <div className="form-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
                    <div style={{ gridColumn: "1/-1" }}>
                        <label style={lbl}>Nombre *</label>
                        <input type="text" value={form.name} onChange={set("name")} required placeholder="La Maldición de Strahd…" style={{ width: "100%" }} />
                    </div>
                    <div>
                        <label style={lbl}>Estado</label>
                        <select value={form.status} onChange={set("status")} style={{ width: "100%" }}>
                            <option value="planning">Planificando</option>
                            <option value="active">En curso</option>
                            <option value="paused">En pausa</option>
                            <option value="completed">Completada</option>
                        </select>
                    </div>
                    <div>
                        <label style={lbl}>Descripción</label>
                        <input type="text" value={form.description} onChange={set("description")} placeholder="Breve resumen…" style={{ width: "100%" }} />
                    </div>
                    <div style={{ gridColumn: "1/-1" }}>
                        <label style={lbl}>Notas del DM (privadas)</label>
                        <textarea value={form.notes} onChange={set("notes")} rows={3} style={{ width: "100%", resize: "vertical" }} />
                    </div>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                    <button type="submit" className="btn btn-primary">{editingId ? "Guardar" : "Crear campaña"}</button>
                    <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
                </div>
            </form>
        </div>
    );
}

// ─── Modal de sala de juego ───────────────────────────────────────────────────

function RoomModal({ campaign, onClose }) {
    const navigate = useNavigate();
    const [maps,           setMaps]           = useState([]);
    const [selectedMapId,  setSelectedMapId]  = useState("");
    const [sessionId,      setSessionId]      = useState(campaign.sessions?.at(-1)?._id ?? "");
    const [roomUrl,        setRoomUrl]        = useState("");
    const [loading,        setLoading]        = useState(true);
    const [placing,        setPlacing]        = useState(false);
    const [placeMsg,       setPlaceMsg]       = useState("");

    useEffect(() => {
        mapsApi.list()
            .then(list => { setMaps(list); if (list.length === 1) setSelectedMapId(list[0]._id); })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    const roomPath = `/campaigns/${campaign._id}/sessions/${sessionId}/play`;

    const generateLink = () => {
        const url = window.location.origin + roomPath;
        navigator.clipboard?.writeText(url);
        setRoomUrl(url);
    };

    // Añade al mapa un token de tipo PC por cada participante que aún no tenga token
    const placeParticipantTokens = async () => {
        if (!selectedMapId || !campaign.participants?.length) return;
        setPlacing(true);
        setPlaceMsg("");
        try {
            const map = await mapsApi.get(selectedMapId);
            const existingCharIds = new Set(
                map.tokens
                    .filter(t => t.character)
                    .map(t => (t.character._id || t.character).toString())
            );

            // Primeras casillas libres: sin fichas ni obstáculos
            const busy = obstacleCells(map);
            map.tokens.forEach(t => busy.add(`${t.x},${t.y}`));
            const free = [];
            for (let y = 0; y < map.grid.rows && free.length < campaign.participants.length; y++) {
                for (let x = 0; x < map.grid.cols; x++) {
                    if (!busy.has(`${x},${y}`)) free.push({ x, y });
                }
            }

            const newTokens = campaign.participants
                .filter(p => p.character && !existingCharIds.has((p.character._id || p.character).toString()))
                .map((p, i) => ({
                    id:        crypto.randomUUID(),
                    kind:      "pc",
                    name:      p.characterName || "PC",
                    x:         free[i]?.x ?? i,
                    y:         free[i]?.y ?? 0,
                    color:     "#1a6e2e",
                    character: p.character._id || p.character,
                    hp:        {},
                    notes:     ""
                }));

            if (newTokens.length === 0) {
                setPlaceMsg("Todos los personajes ya tienen token en este mapa.");
                return;
            }

            await mapsApi.update(selectedMapId, { tokens: [...map.tokens, ...newTokens] });
            setPlaceMsg(`✓ ${newTokens.length} token${newTokens.length > 1 ? "s" : ""} añadido${newTokens.length > 1 ? "s" : ""} en fila 0. Arrástralos a su posición en el editor.`);
        } catch (err) {
            setPlaceMsg("Error al colocar los tokens.");
        } finally {
            setPlacing(false);
        }
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="scroll-card" style={{ maxWidth: 460, width: "92%", padding: "1.5rem" }}
                onClick={e => e.stopPropagation()}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                    <h2 style={{ margin: 0 }}>⚔️ Abrir Sala — {campaign.name}</h2>
                    <button className="btn btn-small" onClick={onClose}>✕</button>
                </div>

                <p style={{ color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))", marginBottom: "1rem" }}>
                    Cada sesión tiene su sala. Los jugadores de la campaña entran con su
                    personaje asignado y ven el mapa que tú elijas.
                </p>

                {campaign.sessions?.length ? (
                    <div className="field" style={{ marginBottom: "1rem" }}>
                        <label htmlFor="sala-sesion" style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Sesión</label>
                        <select id="sala-sesion" value={sessionId} onChange={e => { setSessionId(e.target.value); setRoomUrl(""); }} style={{ width: "100%" }}>
                            {campaign.sessions.map(s => <option key={s._id} value={s._id}>{s.title}</option>)}
                        </select>
                    </div>
                ) : (
                    <p style={{ color: "var(--blood)", fontSize: "max(0.85rem, var(--fs-min))", marginBottom: "1rem" }}>Crea una sesión en la campaña para abrir su sala.</p>
                )}

                {loading ? (
                    <p style={{ color: "var(--ink-faded)" }}>Cargando mapas…</p>
                ) : maps.length === 0 ? (
                    <p style={{ color: "var(--ink-faded)" }}>No tienes mapas guardados. Crea uno primero.</p>
                ) : (
                    <div className="field" style={{ marginBottom: "1rem" }}>
                        <label style={{ display: "block", marginBottom: "0.3rem", fontWeight: 600 }}>Mapa</label>
                        <select value={selectedMapId} onChange={e => { setSelectedMapId(e.target.value); setRoomUrl(""); }}
                            style={{ width: "100%" }}>
                            <option value="">Selecciona un mapa…</option>
                            {maps.map(m => (
                                <option key={m._id} value={m._id}>
                                    {m.name}{m.grid ? ` (${m.grid.cols}×${m.grid.rows})` : ""}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {/* Participantes + botón de auto-colocar tokens */}
                {campaign.participants?.length > 0 && (
                    <div style={{ marginBottom: "1rem", fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem" }}>
                            <strong style={{ color: "var(--ink)" }}>
                                Aventureros ({campaign.participants.length})
                            </strong>
                            <button
                                className="btn btn-small"
                                disabled={!selectedMapId || placing}
                                onClick={placeParticipantTokens}
                                title="Añade un token PC por cada participante que aún no tenga token en el mapa"
                                style={{ fontSize: "max(0.72rem, var(--fs-min))" }}
                            >
                                {placing ? "Colocando…" : "📍 Colocar tokens"}
                            </button>
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem" }}>
                            {campaign.participants.map((p, i) => (
                                <span key={i} className="badge-tag">{p.characterName || "—"}</span>
                            ))}
                        </div>
                        {placeMsg && (
                            <p style={{ margin: "0.4rem 0 0", color: placeMsg.startsWith("✓") ? "var(--gold)" : "var(--blood)", fontSize: "max(0.75rem, var(--fs-min))" }}>
                                {placeMsg}
                            </p>
                        )}
                    </div>
                )}

                <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
                    <button
                        className="btn btn-primary"
                        disabled={!sessionId}
                        onClick={generateLink}
                        style={{ flex: 1 }}
                    >
                        🔗 Copiar enlace jugadores
                    </button>
                    <button
                        className="btn"
                        disabled={!sessionId}
                        onClick={() => navigate(selectedMapId ? `${roomPath}?map=${selectedMapId}` : roomPath)}
                        style={{ flex: 1 }}
                        title="Entra en la sala con el mapa elegido"
                    >
                        ⚔️ Entrar a la sala
                    </button>
                </div>

                {roomUrl && (
                    <div style={{ background: "rgba(0,0,0,0.1)", borderRadius: 4, padding: "0.6rem 0.75rem", fontSize: "max(0.78rem, var(--fs-min))", wordBreak: "break-all", color: "var(--ink-faded)", border: "1px solid var(--parchment-shadow)" }}>
                        <strong style={{ color: "var(--gold)", display: "block", marginBottom: "0.2rem" }}>✓ Enlace copiado</strong>
                        {roomUrl}
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Detalle de campaña ───────────────────────────────────────────────────────

function CampaignDetail({ campaign, colorIndex, onClose, onSelectSession, onChanged, onError, onFlash, onEdit, onDelete }) {
    const { color, bg } = campaignColor(colorIndex);
    const [tab, setTab]           = useState("sessions"); // "sessions" | "participants" | "gallery" | "notes"
    const [showSessionForm, setShowSessionForm] = useState(false);
    const [sessionForm, setSessionForm]         = useState(emptySessionForm());
    const [editingSessionId, setEditingSessionId] = useState(null);
    const [expandedSession,  setExpandedSession] = useState(null);
    const [showRoomModal,    setShowRoomModal]    = useState(false);

    const submitSession = async (e) => {
        e.preventDefault();
        try {
            if (editingSessionId) {
                await campaignsApi.updateSession(campaign._id, editingSessionId, sessionForm);
                onFlash("Sesión actualizada");
            } else {
                await campaignsApi.addSession(campaign._id, sessionForm);
                onFlash("Sesión creada");
            }
            setShowSessionForm(false);
            setEditingSessionId(null);
            setSessionForm(emptySessionForm());
            onChanged();
        } catch (e) { onError(e.message); }
    };

    const deleteSession = async (s) => {
        if (!confirm(`¿Eliminar la sesión "${s.title}"?`)) return;
        try {
            await campaignsApi.removeSession(campaign._id, s._id);
            onFlash("Sesión eliminada");
            onChanged();
        } catch (e) { onError(e.message); }
    };

    const openEditSession = (s) => {
        setSessionForm({
            title:     s.title,
            date:      s.date ? s.date.slice(0, 10) : "",
            summary:   s.summary || "",
            duration:  s.duration ?? "",
            attendees: (s.attendees || []).map(a => (a._id || a).toString())
        });
        setEditingSessionId(s._id);
        setShowSessionForm(true);
    };

    const sessions = [...(campaign.sessions || [])].sort((a, b) => {
        if (a.date && b.date) return new Date(a.date) - new Date(b.date);
        return new Date(a.createdAt) - new Date(b.createdAt);
    });

    return (
        <div className="scroll-card" style={{ padding: "1.4rem", borderTop: `4px solid ${color}` }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", marginBottom: "0.75rem" }}>
                <div style={{ flex: 1, minWidth: "140px" }}>
                    <h2 style={{ margin: 0, color }}>{campaign.name}</h2>
                    <div style={{ margin: "0.2rem 0" }}><StatusBadge status={campaign.status} /></div>
                    {campaign.description && <p style={{ margin: "0.3rem 0 0", color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))" }}>{campaign.description}</p>}
                </div>
                <div style={{ display: "flex", gap: "0.4rem", flexShrink: 0, alignItems: "flex-start", flexWrap: "wrap" }}>
                    <div className="mobile-only">
                        <button className="btn btn-small" onClick={onEdit}><IconEdit /> Editar</button>
                        <button className="btn btn-small btn-danger" onClick={onDelete}>× Eliminar</button>
                    </div>
                    <button
                        className="btn btn-small"
                        onClick={() => setShowRoomModal(true)}
                        style={{ background: "#1a3a1a", color: "#88cc88", borderColor: "#2a6a2a" }}
                    >
                        ⚔️ Abrir Sala
                    </button>
                    <button className="btn btn-small" onClick={onClose}>✕</button>
                </div>
            </div>

            {/* Modal de sala */}
            {showRoomModal && (
                <RoomModal
                    campaign={campaign}
                    onClose={() => setShowRoomModal(false)}
                />
            )}

            {/* Pestañas internas */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", borderBottom: `2px solid ${color}`, marginBottom: "1rem" }}>
                {[
                    ["dashboard", "📊 Resumen"],
                    ["sessions", "Sesiones"],
                    ["calendar", "📅 Calendario"],
                    ["timeline", "🕒 Línea temporal"],
                    ["participants", "Aventureros"],
                    ["gallery", "⚔️ Galería"],
                    ["templates", "🗒️ Plantillas"],
                    ["suggest", "✨ Sugerir monstruos"],
                    ["polls", "🗳️ Encuestas"],
                    ["notes", "Notas DM"],
                    ["shared", "🤝 Compartidas"],
                ].map(([id, label]) => (
                    <button
                        key={id}
                        className="btn btn-small"
                        style={{ borderRadius: "4px 4px 0 0", borderBottom: "none", opacity: tab === id ? 1 : 0.55, fontWeight: tab === id ? 700 : 400, background: tab === id ? bg : undefined, color: tab === id ? color : undefined }}
                        onClick={() => setTab(id)}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* ── Resumen ── */}
            {tab === "dashboard" && <CampaignDashboard campaign={campaign} color={color} bg={bg} />}

            {/* ── Sesiones ── */}
            {tab === "sessions" && (
                <div>
                    {!showSessionForm && (
                        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.75rem" }}>
                            <button className="btn btn-primary" onClick={() => { setSessionForm(emptySessionForm()); setEditingSessionId(null); setShowSessionForm(true); }}>
                                + Nueva sesión
                            </button>
                        </div>
                    )}

                    {showSessionForm && (
                        <SessionForm
                            form={sessionForm}
                            setForm={setSessionForm}
                            editingId={editingSessionId}
                            participants={campaign.participants || []}
                            onSubmit={submitSession}
                            onCancel={() => { setShowSessionForm(false); setEditingSessionId(null); }}
                        />
                    )}

                    {!showSessionForm && (sessions.length === 0 ? (
                        <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Aún no hay sesiones. Crea la primera.</p>
                    ) : (
                        <>
                            <p style={{ margin: "0 0 0.75rem", fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                                {sessions.length} sesión{sessions.length !== 1 ? "es" : ""}
                            </p>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "0.6rem" }}>
                                {sessions.map((s, i) => {
                                    const isExp = expandedSession === s._id;
                                    return (
                                        <div
                                            key={s._id}
                                            style={{ background: isExp ? bg : "var(--parchment)", border: `1px solid ${color}33`, borderLeft: `3px solid ${color}`, borderRadius: "4px", overflow: "hidden", cursor: "pointer" }}
                                            onClick={() => setExpandedSession(id => id === s._id ? null : s._id)}
                                        >
                                            <div style={{ padding: "0.65rem 0.85rem" }}>
                                                <div style={{ fontSize: "max(0.68rem, var(--fs-min))", color, fontFamily: "var(--font-label)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.15rem" }}>
                                                    Sesión {i + 1}
                                                </div>
                                                <div style={{ fontWeight: 700, fontSize: "max(0.88rem, var(--fs-min))", color: "var(--ink)", overflow: "hidden", textOverflow: isExp ? undefined : "ellipsis", whiteSpace: isExp ? undefined : "nowrap", marginBottom: "0.2rem" }} title={s.title}>
                                                    {s.title}
                                                </div>
                                                <div style={{ fontSize: "max(0.72rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                                                    {s.date ? new Date(s.date).toLocaleDateString("es-ES") + " · " : ""}
                                                    {s.log?.length || 0} entrada{s.log?.length !== 1 ? "s" : ""}
                                                </div>
                                            </div>

                                            {isExp && (
                                                <div style={{ padding: "0.5rem 0.85rem 0.7rem", borderTop: `1px dashed ${color}44` }} onClick={e => e.stopPropagation()}>
                                                    {s.summary && <p style={{ margin: "0 0 0.5rem", fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>{s.summary}</p>}
                                                    <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                                                        <button className="btn btn-small btn-primary" onClick={() => onSelectSession(s)}>Abrir</button>
                                                        <button className="btn btn-small" onClick={() => openEditSession(s)}><IconEdit /> Editar</button>
                                                        <button className="btn btn-small btn-danger" onClick={() => deleteSession(s)}>× Eliminar</button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    ))}
                </div>
            )}

            {/* ── Calendario ── */}
            {tab === "calendar" && <CalendarPanel campaign={campaign} color={color} bg={bg} onSelectSession={onSelectSession} />}

            {/* ── Línea temporal ── */}
            {tab === "timeline" && <TimelinePanel campaign={campaign} color={color} onSelectSession={onSelectSession} />}

            {/* ── Aventureros ── */}
            {tab === "participants" && (
                <ParticipantsPanel
                    campaign={campaign}
                    onChanged={onChanged}
                    onError={onError}
                    onFlash={onFlash}
                />
            )}

            {/* ── Galería de encuentros ── */}
            {tab === "gallery" && <EncounterGallery campaign={campaign} />}

            {/* ── Plantillas de encuentro ── */}
            {tab === "templates" && (
                <TemplatesPanel campaign={campaign} onChanged={onChanged} onError={onError} onFlash={onFlash} />
            )}

            {/* ── Sugerencia de monstruos con IA ── */}
            {tab === "suggest" && (
                <MonsterSuggestPanel campaign={campaign} onChanged={onChanged} onError={onError} onFlash={onFlash}
                    DetailModal={MonsterDetailModal} />
            )}

            {/* ── Encuestas de disponibilidad ── */}
            {tab === "polls" && (
                <PollsPanel campaign={campaign} color={color} bg={bg} onChanged={onChanged} onError={onError} onFlash={onFlash} />
            )}

            {/* ── Notas DM ── */}
            {tab === "notes" && (
                <NotesPanel
                    campaign={campaign}
                    onChanged={onChanged}
                    onError={onError}
                    onFlash={onFlash}
                />
            )}

            {/* ── Notas compartidas con jugadores ── */}
            {tab === "shared" && (
                <SharedNotesPanel campaign={campaign} onChanged={onChanged} onError={onError} onFlash={onFlash} />
            )}
        </div>
    );
}

// ─── Resumen de campaña (dashboard) ──────────────────────────────────────────
// Métricas calculadas a partir de los datos ya cargados en `campaign`
// (sesiones, bitácora, participantes) — sin peticiones adicionales al servidor.

function CampaignDashboard({ campaign, color, bg }) {
    const sessions     = campaign.sessions || [];
    const participants = campaign.participants || [];

    const sessionsWithDate = sessions
        .filter(s => s.date)
        .sort((a, b) => new Date(a.date) - new Date(b.date));

    const now    = new Date();
    const past   = sessionsWithDate.filter(s => new Date(s.date) <= now);
    const future = sessionsWithDate.filter(s => new Date(s.date) > now);
    const lastSession = past[past.length - 1] || null;
    const nextSession = future[0] || null;

    let avgGapDays = null;
    if (sessionsWithDate.length >= 2) {
        const gaps = sessionsWithDate.slice(1).map((s, i) =>
            (new Date(s.date) - new Date(sessionsWithDate[i].date)) / 86400000
        );
        avgGapDays = Math.round(gaps.reduce((sum, g) => sum + g, 0) / gaps.length);
    }

    const logCounts    = { diary: 0, note: 0, encounter: 0 };
    const monsterCount = {};
    sessions.forEach(session => {
        (session.log || []).forEach(entry => {
            logCounts[entry.kind] = (logCounts[entry.kind] || 0) + 1;
            if (entry.kind !== "encounter") return;

            const monsters = entry.monsters?.length > 0 ? entry.monsters : (entry.monster ? [entry.monster] : []);
            const names = monsters.length > 0
                ? monsters.map(m => (typeof m === "object" && m.name) ? m.name : null).filter(Boolean)
                : (entry.monsterNames?.length > 0 ? entry.monsterNames : (entry.monsterName ? [entry.monsterName] : []));
            names.forEach(name => { monsterCount[name] = (monsterCount[name] || 0) + 1; });
        });
    });
    const totalLogEntries = logCounts.diary + logCounts.note + logCounts.encounter;
    const topMonsters     = Object.entries(monsterCount).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const totalMinutes = sessions.reduce((sum, s) => sum + (typeof s.duration === "number" ? s.duration : 0), 0);
    const totalHours   = totalMinutes > 0 ? Math.round((totalMinutes / 60) * 10) / 10 : null;

    const sessionsWithAttendance = sessions.filter(s => (s.attendees || []).length > 0);
    const attendance = {};
    sessionsWithAttendance.forEach(session => {
        (session.attendees || []).forEach(a => {
            const id   = (a._id || a).toString();
            const name = a.name || "Personaje";
            if (!attendance[id]) attendance[id] = { id, name, count: 0 };
            attendance[id].count++;
        });
    });
    const attendanceRanking = Object.values(attendance).sort((a, b) => b.count - a.count);

    const fmtDate = (d) => new Date(d).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });

    const stats = [
        { label: "Sesiones jugadas",     value: sessions.length },
        { label: "Aventureros",          value: participants.length },
        { label: "Encuentros",           value: logCounts.encounter },
        { label: "Entradas de bitácora", value: totalLogEntries },
    ];
    if (totalHours != null) stats.push({ label: "Horas jugadas", value: totalHours });

    return (
        <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "0.6rem", marginBottom: "1.2rem" }}>
                {stats.map(({ label, value }) => (
                    <div key={label} style={{ background: bg, border: `1px solid ${color}33`, borderLeft: `3px solid ${color}`, borderRadius: "4px", padding: "0.65rem 0.85rem", textAlign: "center" }}>
                        <div className="rpg-number" style={{ fontSize: "1.6rem", fontWeight: 700, color, lineHeight: 1 }}>{value}</div>
                        <div style={{ fontSize: "max(0.7rem, var(--fs-min))", color: "var(--ink-faded)", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: "0.25rem" }}>{label}</div>
                    </div>
                ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.2rem" }}>
                <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: "0 0 0.5rem", fontSize: "0.95rem", color }}>📅 Ritmo de juego</h3>
                    {sessionsWithDate.length === 0 ? (
                        <p style={{ color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))" }}>Aún no hay sesiones con fecha registrada.</p>
                    ) : (
                        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "max(0.85rem, var(--fs-min))" }}>
                            {lastSession && (
                                <li><strong style={{ color: "var(--ink)" }}>Última sesión:</strong>{" "}
                                    <span style={{ color: "var(--ink-faded)" }}>{lastSession.title} · {fmtDate(lastSession.date)}</span></li>
                            )}
                            {nextSession && (
                                <li><strong style={{ color: "var(--ink)" }}>Próxima sesión:</strong>{" "}
                                    <span style={{ color: "var(--ink-faded)" }}>{nextSession.title} · {fmtDate(nextSession.date)}</span></li>
                            )}
                            {avgGapDays != null && (
                                <li><strong style={{ color: "var(--ink)" }}>Cadencia media:</strong>{" "}
                                    <span style={{ color: "var(--ink-faded)" }}>cada {avgGapDays} día{avgGapDays !== 1 ? "s" : ""}</span></li>
                            )}
                        </ul>
                    )}
                </div>

                <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: "0 0 0.5rem", fontSize: "0.95rem", color }}>📖 Bitácora</h3>
                    {totalLogEntries === 0 ? (
                        <p style={{ color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))" }}>Aún no hay entradas registradas en el diario de sesiones.</p>
                    ) : (
                        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                            {Object.entries(LOG_KIND_LABEL).map(([kind, label]) => (
                                <li key={kind} style={{ display: "grid", gridTemplateColumns: "20px 1fr auto", alignItems: "center", gap: "0.4rem", fontSize: "max(0.85rem, var(--fs-min))" }}>
                                    <span>{LOG_KIND_ICON[kind]}</span>
                                    <span style={{ display: "flex", alignItems: "center", gap: "0.4rem", minWidth: 0 }}>
                                        <span style={{ color: "var(--ink)" }}>{label}</span>
                                        <BarTrack value={logCounts[kind] || 0} max={totalLogEntries} color={color} />
                                    </span>
                                    <span style={{ color, fontWeight: 700 }}>{logCounts[kind] || 0}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: "0 0 0.5rem", fontSize: "0.95rem", color }}>🎭 Asistencia</h3>
                    {attendanceRanking.length === 0 ? (
                        <p style={{ color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))" }}>Aún no se ha registrado la asistencia de ninguna sesión.</p>
                    ) : (
                        <>
                            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                                {attendanceRanking.map(({ id, name, count }) => (
                                    <li key={id} style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "center", gap: "0.4rem", fontSize: "max(0.85rem, var(--fs-min))" }}>
                                        <span style={{ display: "flex", alignItems: "center", gap: "0.4rem", minWidth: 0 }}>
                                            <span style={{ color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={name}>{name}</span>
                                            <BarTrack value={count} max={sessionsWithAttendance.length} color={color} />
                                        </span>
                                        <span style={{ color, fontWeight: 700 }}>{count}/{sessionsWithAttendance.length}</span>
                                    </li>
                                ))}
                            </ul>
                            <p style={{ ...hint, marginTop: "0.5rem" }}>
                                Sobre {sessionsWithAttendance.length} sesión{sessionsWithAttendance.length !== 1 ? "es" : ""} con asistencia registrada.
                            </p>
                        </>
                    )}
                </div>

                <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: "0 0 0.5rem", fontSize: "0.95rem", color }}>⚔️ Rivales habituales</h3>
                    {topMonsters.length === 0 ? (
                        <p style={{ color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))" }}>Sin encuentros registrados todavía.</p>
                    ) : (
                        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                            {topMonsters.map(([name, count]) => (
                                <li key={name} style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", fontSize: "max(0.85rem, var(--fs-min))" }}>
                                    <span style={{ color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={name}>{name}</span>
                                    <span style={{ color, fontWeight: 700, flexShrink: 0 }}>× {count}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
}

// Barra de proporción ligera — evita depender de una librería de gráficos para el resumen.
function BarTrack({ value, max, color }) {
    const pct = max > 0 ? Math.round((value / max) * 100) : 0;
    return (
        <span style={{ flex: 1, minWidth: "40px", height: "6px", borderRadius: "3px", background: `${color}22`, overflow: "hidden" }}>
            <span style={{ display: "block", height: "100%", width: `${pct}%`, background: color, borderRadius: "3px" }} />
        </span>
    );
}

// ─── Modal de detalle de monstruo ────────────────────────────────────────────

function MonsterDetailModal({ monsterId, onClose }) {
    const [monster, setMonster] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error,   setError]   = useState("");

    useEffect(() => {
        monstersApi.get(monsterId)
            .then(m => setMonster(m))
            .catch(e => setError(e.message))
            .finally(() => setLoading(false));
    }, [monsterId]);

    const abil = (key) => {
        const v = monster?.abilityScores?.[key] ?? 10;
        const mod = Math.floor((v - 10) / 2);
        return `${v} (${mod >= 0 ? "+" : ""}${mod})`;
    };

    const { color, bg } = monster ? monsterTypeColor(monster.type) : { color: "var(--gold)", bg: "transparent" };

    return (
        <div className="modal-overlay" onClick={onClose} style={{ zIndex: 200 }}>
            <div
                className="scroll-card"
                onClick={e => e.stopPropagation()}
                style={{ maxWidth: "620px", width: "90%", maxHeight: "85vh", overflowY: "auto", margin: "auto", borderTop: `4px solid ${color}` }}
            >
                {loading && <p style={{ color: "var(--ink-faded)" }}>Cargando…</p>}
                {error   && <p style={{ color: "var(--blood)" }}>{error}</p>}
                {monster && (
                    <>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                            <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
                                {monsterImage(monster) && (
                                    <img src={monsterImage(monster)} alt={monster.name}
                                        style={{ width: "64px", height: "64px", objectFit: "cover", borderRadius: "2px", border: "1px solid var(--ink-faded)", flexShrink: 0 }} />
                                )}
                                <div>
                                    <h2 style={{ margin: 0, color }}>{monster.name}</h2>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", marginTop: "0.3rem" }}>
                                        <span className="badge-tag">{monster.size}</span>
                                        <span className="badge-tag" style={{ background: bg, color, border: `1px solid ${color}40` }}>
                                            {monster.type}{monster.subtype ? ` (${monster.subtype})` : ""}
                                        </span>
                                        <span className="badge-tag" style={{ background: "rgba(160,32,32,0.15)" }}>CR {monster.challengeRating}</span>
                                        {monster.alignment && <span style={{ fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)", alignSelf: "center" }}>{monster.alignment}</span>}
                                    </div>
                                </div>
                            </div>
                            <button className="btn btn-small" onClick={onClose}>✕</button>
                        </div>

                        <div style={{ fontSize: "0.9rem", lineHeight: 1.7, marginBottom: "0.75rem" }}>
                            <div><strong>CA:</strong> {monster.armorClass}{monster.armorClassNote && ` (${monster.armorClassNote})`}</div>
                            <div><strong>Puntos de golpe:</strong> {monster.hitPoints?.average}{monster.hitPoints?.roll && ` (${monster.hitPoints.roll})`}</div>
                            <div><strong>Velocidad:</strong> {(monster.speed || []).join(", ") || "—"}</div>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(50px, 1fr))", gap: "0.4rem", margin: "0.75rem 0", fontSize: "max(0.85rem, var(--fs-min))", textAlign: "center" }}>
                            {["strength","dexterity","constitution","intelligence","wisdom","charisma"].map(k => (
                                <div key={k}>
                                    <div style={{ fontFamily: "var(--font-label)", fontSize: "max(0.65rem, var(--fs-min))", color: "var(--ink-faded)", textTransform: "uppercase" }}>{k.slice(0,3)}</div>
                                    <strong>{abil(k)}</strong>
                                </div>
                            ))}
                        </div>

                        <div style={{ fontSize: "max(0.85rem, var(--fs-min))", lineHeight: 1.6, marginBottom: "0.5rem" }}>
                            {monster.senses?.length > 0           && <div><strong>Sentidos:</strong> {monster.senses.join(", ")}, Percepción pasiva {monster.passivePerception}</div>}
                            {monster.languages?.length > 0        && <div><strong>Idiomas:</strong> {monster.languages.join(", ")}</div>}
                            {monster.damageResistances?.length > 0 && <div><strong>Resistencias:</strong> {monster.damageResistances.join(", ")}</div>}
                            {monster.damageImmunities?.length > 0  && <div><strong>Inmunidades:</strong> {monster.damageImmunities.join(", ")}</div>}
                            {monster.conditionImmunities?.length > 0 && <div><strong>Inmunidad a condiciones:</strong> {monster.conditionImmunities.join(", ")}</div>}
                        </div>

                        {monster.actions?.length > 0 && <ActionsGroup actions={monster.actions} />}

                        {monster.spellcastingNote && (
                            <div style={{ marginTop: "0.75rem", padding: "0.6rem", background: "rgba(184,134,11,0.08)", borderLeft: "3px solid var(--gold)", borderRadius: "2px", fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>
                                <strong>Lanzamiento de conjuros:</strong> {monster.spellcastingNote}
                            </div>
                        )}
                        {monster.description && (
                            <div style={{ marginTop: "0.75rem", fontStyle: "italic", whiteSpace: "pre-wrap", fontSize: "0.9rem" }}>{monster.description}</div>
                        )}
                        {monster.dmNotes && (
                            <div style={{ marginTop: "0.75rem", padding: "0.6rem", background: "rgba(139,0,0,0.08)", borderLeft: "3px solid var(--blood)", borderRadius: "2px", fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>
                                <strong>📝 Notas del DM:</strong><br />{monster.dmNotes}
                            </div>
                        )}
                    </>
                )}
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
    const order  = ["trait", "action", "bonus", "reaction", "legendary", "lair"];
    const titles = { trait: "Rasgos", action: "Acciones", bonus: "Acciones adicionales", reaction: "Reacciones", legendary: "Acciones legendarias", lair: "Acciones de guarida" };
    return (
        <>
            {order.filter(k => grouped[k]).map(k => (
                <div key={k} style={{ marginTop: "0.75rem" }}>
                    <h4 style={{ borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem", marginBottom: "0.4rem" }}>{titles[k]}</h4>
                    {grouped[k].map(a => (
                        <div key={a._id} style={{ marginBottom: "0.5rem", fontSize: "max(0.88rem, var(--fs-min))" }}>
                            <strong>{a.name}.</strong>{" "}
                            {(a.attackBonus !== undefined && a.attackBonus !== null && a.attackBonus !== "") && (
                                <em>Ataque: {a.attackBonus >= 0 ? "+" : ""}{a.attackBonus} al golpe{a.reach && `, alcance ${a.reach}`}. Impacto: {a.damage}{a.damageType ? ` de daño ${a.damageType}` : ""}.</em>
                            )}{" "}
                            <span style={{ whiteSpace: "pre-wrap" }}>{a.description}</span>
                        </div>
                    ))}
                </div>
            ))}
        </>
    );
}

// ─── Galería de encuentros ────────────────────────────────────────────────────

function EncounterGallery({ campaign }) {
    const [modalMonsterId, setModalMonsterId] = useState(null);
    const monsterMap = {};

    (campaign.sessions || []).forEach(session => {
        (session.log || []).forEach(entry => {
            if (entry.kind !== "encounter") return;

            // Formato nuevo: array de monstruos poblados
            const monsters = entry.monsters?.length > 0
                ? entry.monsters
                : entry.monster ? [entry.monster] : [];

            monsters.forEach(m => {
                const id   = (m._id || m).toString();
                const name = (typeof m === "object" && m.name) ? m.name
                           : entry.monsterNames?.[0] || entry.monsterName || "Desconocido";
                const type = typeof m === "object" ? m.type : null;
                const cr   = typeof m === "object" ? m.challengeRating : null;

                if (!monsterMap[id]) {
                    monsterMap[id] = { id, name, type, cr, count: 0, sessions: [] };
                }
                monsterMap[id].count++;
                if (!monsterMap[id].sessions.includes(session.title)) {
                    monsterMap[id].sessions.push(session.title);
                }
            });
        });
    });

    const entries = Object.values(monsterMap).sort((a, b) => b.count - a.count);

    if (entries.length === 0) {
        return <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Aún no hay encuentros registrados en esta campaña.</p>;
    }

    return (
        <div>
            {modalMonsterId && (
                <MonsterDetailModal monsterId={modalMonsterId} onClose={() => setModalMonsterId(null)} />
            )}
            <p style={{ margin: "0 0 0.75rem", fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                {entries.length} criatura{entries.length !== 1 ? "s" : ""} distintas · {entries.reduce((s, e) => s + e.count, 0)} apariciones en total
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "0.6rem" }}>
                {entries.map(m => {
                    const { color, bg } = monsterTypeColor(m.type);
                    return (
                        <div
                            key={m.id}
                            onClick={() => setModalMonsterId(m.id)}
                            style={{ background: bg, border: `1px solid ${color}33`, borderLeft: `3px solid ${color}`, borderRadius: "4px", padding: "0.65rem 0.85rem", cursor: "pointer", transition: "box-shadow 0.15s" }}
                            onMouseEnter={e => e.currentTarget.style.boxShadow = `0 0 0 2px ${color}66`}
                            onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
                        >
                            <div style={{ fontWeight: 700, fontSize: "max(0.88rem, var(--fs-min))", color, marginBottom: "0.2rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={m.name}>
                                {m.name}
                            </div>
                            <div style={{ fontSize: "max(0.72rem, var(--fs-min))", color: "var(--ink-faded)", marginBottom: "0.35rem" }}>
                                {[m.type, m.cr != null ? `CR ${m.cr}` : null].filter(Boolean).join(" · ") || "Sin datos"}
                            </div>
                            <div style={{ fontSize: "max(0.8rem, var(--fs-min))" }}>
                                <strong style={{ color }}>{m.count}</strong>
                                <span style={{ color: "var(--ink-faded)" }}> × · {m.sessions.length} sesión{m.sessions.length !== 1 ? "es" : ""}</span>
                            </div>
                            <div style={{ fontSize: "max(0.68rem, var(--fs-min))", color: "var(--ink-faded)", marginTop: "0.25rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={m.sessions.join(", ")}>
                                {m.sessions.join(", ")}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// ─── Panel de participantes ───────────────────────────────────────────────────

function ParticipantsPanel({ campaign, onChanged, onError, onFlash }) {
    const [query, setQuery]           = useState("");
    const [results, setResults]       = useState([]);
    const [searching, setSearching]   = useState(false);
    const timer = useRef(null);

    useEffect(() => {
        if (query.trim().length < 2) { setResults([]); return; }
        clearTimeout(timer.current);
        timer.current = setTimeout(async () => {
            setSearching(true);
            try { setResults(await charactersSearchApi.search(query.trim())); }
            catch (e) { onError(e.message); }
            finally { setSearching(false); }
        }, 350);
        return () => clearTimeout(timer.current);
    }, [query]);

    const add = async (char) => {
        try {
            await campaignsApi.addParticipant(campaign._id, char._id);
            setQuery(""); setResults([]);
            onFlash(`${char.name} añadido a la campaña`);
            onChanged();
        } catch (e) { onError(e.message); }
    };

    const remove = async (charId) => {
        if (!confirm("¿Quitar este aventurero de la campaña?")) return;
        try {
            await campaignsApi.removeParticipant(campaign._id, charId);
            onFlash("Aventurero retirado");
            onChanged();
        } catch (e) { onError(e.message); }
    };

    const participantIds = new Set(campaign.participants?.map(p => p.character?._id || p.character));

    return (
        <div>
            <p style={{ margin: "0 0 0.75rem", fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                {campaign.participants?.length || 0} aventurero{campaign.participants?.length !== 1 ? "s" : ""} en la campaña
            </p>

            {campaign.participants?.length > 0 ? (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "0.6rem", marginBottom: "1.25rem" }}>
                    {campaign.participants.map(p => {
                        const c = p.character;
                        const name = c?.name || p.characterName;
                        return (
                            <div key={c?._id || p.characterName}
                                style={{ background: "var(--parchment)", border: "1px solid var(--parchment-shadow)", borderLeft: "3px solid var(--gold)", borderRadius: "4px", padding: "0.65rem 0.85rem" }}>
                                <div style={{ fontWeight: 700, fontSize: "max(0.88rem, var(--fs-min))", color: "var(--ink)", marginBottom: "0.2rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={name}>
                                    {name}
                                </div>
                                {c && (
                                    <div style={{ fontSize: "max(0.72rem, var(--fs-min))", color: "var(--ink-faded)", marginBottom: "0.4rem" }}>
                                        {c.charClass} · Nv. {c.level}
                                    </div>
                                )}
                                <button className="btn btn-small btn-danger" style={{ fontSize: "max(0.72rem, var(--fs-min))", padding: "0.2rem 0.5rem" }} onClick={() => remove(c?._id)}>Quitar</button>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <p style={{ color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))", marginBottom: "1rem" }}>Ningún aventurero todavía.</p>
            )}

            <label style={lbl}>Buscar personaje por nombre</label>
            <input type="text" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nombre del personaje…" style={{ width: "100%" }} />
            {searching && <p style={hint}>Buscando…</p>}
            {results.length > 0 && (
                <ul style={{ listStyle: "none", padding: 0, marginTop: "0.5rem", border: "1px solid var(--parchment-shadow)", borderRadius: "4px", overflow: "hidden" }}>
                    {results.map(c => {
                        const already = participantIds.has(c._id);
                        return (
                            <li key={c._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.45rem 0.75rem", borderBottom: "1px solid var(--parchment-shadow)" }}>
                                <div>
                                    <strong style={{ fontSize: "max(0.88rem, var(--fs-min))" }}>{c.name}</strong>
                                    <span style={{ fontSize: "max(0.78rem, var(--fs-min))", color: "var(--ink-faded)", marginLeft: "0.4rem" }}>{c.charClass} nv.{c.level}</span>
                                    {c.user?.username && <span style={{ fontSize: "max(0.75rem, var(--fs-min))", color: "var(--ink-faded)", marginLeft: "0.3rem" }}>— {c.user.username}</span>}
                                </div>
                                <button className="btn btn-small btn-gold" disabled={already} onClick={() => add(c)}>{already ? "Ya está" : "Añadir"}</button>
                            </li>
                        );
                    })}
                </ul>
            )}
            {query.trim().length >= 2 && !searching && results.length === 0 && <p style={hint}>Sin resultados.</p>}
        </div>
    );
}

// ─── Panel de notas DM ────────────────────────────────────────────────────────

function NotesPanel({ campaign, onChanged, onError, onFlash }) {
    const [adding, setAdding] = useState(false);

    const addCard = async () => {
        setAdding(true);
        try {
            await campaignsApi.addNoteCard(campaign._id, { content: "" });
            onChanged();
        } catch (e) { onError(e.message); }
        finally { setAdding(false); }
    };

    const cards = campaign.noteCards || [];

    return (
        <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <p style={{ margin: 0, fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                    {cards.length} nota{cards.length !== 1 ? "s" : ""}
                </p>
                <button className="btn btn-primary btn-small" onClick={addCard} disabled={adding}>
                    + Nueva nota
                </button>
            </div>

            {cards.length === 0 && (
                <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Sin notas todavía. Añade tramas, secretos o recordatorios.</p>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "0.6rem", alignItems: "start" }}>
                {cards.map(note => (
                    <NoteCard
                        key={note._id}
                        note={note}
                        campaignId={campaign._id}
                        onDeleted={onChanged}
                        onError={onError}
                        onFlash={onFlash}
                    />
                ))}
            </div>
        </div>
    );
}

function NoteCard({ note, campaignId, onDeleted, onError, onFlash }) {
    const [content,      setContent]      = useState(note.content);
    const [savedContent, setSavedContent] = useState(note.content);
    const [editing,      setEditing]      = useState(!note.content); // nueva nota vacía → entra directo en edición
    const [saving,       setSaving]       = useState(false);
    const dirty = content !== savedContent;

    const save = async () => {
        setSaving(true);
        try {
            await campaignsApi.updateNoteCard(campaignId, note._id, { content });
            setSavedContent(content);
            setEditing(false);
            onFlash("Nota guardada");
        } catch (e) { onError(e.message); }
        finally { setSaving(false); }
    };

    const cancel = () => {
        setContent(savedContent);
        setEditing(false);
    };

    const remove = async () => {
        if (!confirm("¿Eliminar esta nota?")) return;
        try {
            await campaignsApi.removeNoteCard(campaignId, note._id);
            onDeleted();
        } catch (e) { onError(e.message); }
    };

    return (
        <div
            style={{ background: "var(--parchment)", border: "1px solid var(--parchment-shadow)", borderLeft: "3px solid var(--gold)", borderRadius: "4px", padding: "0.7rem 0.85rem", display: "flex", flexDirection: "column", gap: "0.4rem", cursor: editing ? "default" : "pointer" }}
            onClick={!editing ? () => setEditing(true) : undefined}
        >
            {editing ? (
                <textarea
                    autoFocus
                    value={content}
                    onChange={e => setContent(e.target.value)}
                    rows={5}
                    placeholder="Escribe aquí tu nota…"
                    onClick={e => e.stopPropagation()}
                    style={{ width: "100%", minWidth: 0, boxSizing: "border-box", resize: "vertical", background: "transparent", border: "none", outline: "none", fontSize: "max(0.85rem, var(--fs-min))", lineHeight: 1.6, color: "var(--ink)", fontFamily: "inherit", padding: 0 }}
                />
            ) : (
                <div style={{ minHeight: "4rem", fontSize: "max(0.85rem, var(--fs-min))", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word", color: content ? "var(--ink)" : "var(--ink-faded)" }}>
                    {content || "Haz clic para escribir…"}
                </div>
            )}

            {editing && (
                <div style={{ borderTop: "1px dashed var(--parchment-shadow)", paddingTop: "0.4rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                    <div style={{ display: "flex", gap: "0.3rem" }}>
                        <button className="btn btn-small btn-primary" style={{ flex: 1, fontSize: "max(0.75rem, var(--fs-min))" }} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); save(); }} disabled={!dirty || saving}>
                            {saving ? "Guardando" : "Guardar"}
                        </button>
                        <button className="btn btn-small" style={{ flex: 1, fontSize: "max(0.75rem, var(--fs-min))" }} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); cancel(); }}>Cancelar</button>
                    </div>
                    <button className="btn btn-small btn-danger" style={{ fontSize: "max(0.75rem, var(--fs-min))" }} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); remove(); }}>Eliminar</button>
                </div>
            )}
        </div>
    );
}

// ─── Calendario de campaña ────────────────────────────────────────────────────

function CalendarPanel({ campaign, color, bg, onSelectSession }) {
    const sessions = (campaign.sessions || []).filter(s => s.date);

    const [cursor, setCursor] = useState(() => {
        const sorted = [...sessions].sort((a, b) => new Date(b.date) - new Date(a.date));
        return sorted[0] ? new Date(sorted[0].date) : new Date();
    });

    const year  = cursor.getFullYear();
    const month = cursor.getMonth();

    const byDay = {};
    sessions.forEach(s => {
        const d = new Date(s.date);
        if (d.getFullYear() === year && d.getMonth() === month) {
            (byDay[d.getDate()] = byDay[d.getDate()] || []).push(s);
        }
    });

    const firstDow     = (new Date(year, month, 1).getDay() + 6) % 7; // lunes = 0
    const daysInMonth  = new Date(year, month + 1, 0).getDate();
    const cells        = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

    const monthLabel = cursor.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    const today = new Date();
    const isToday = (d) => d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

    return (
        <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.85rem" }}>
                <button className="btn btn-small" onClick={() => setCursor(new Date(year, month - 1, 1))}>← Anterior</button>
                <h3 style={{ margin: 0, color, textTransform: "capitalize" }}>{monthLabel}</h3>
                <button className="btn btn-small" onClick={() => setCursor(new Date(year, month + 1, 1))}>Siguiente →</button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "0.3rem", marginBottom: "0.3rem" }}>
                {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map(d => (
                    <div key={d} style={{ textAlign: "center", fontSize: "max(0.68rem, var(--fs-min))", color: "var(--ink-faded)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{d}</div>
                ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "0.3rem" }}>
                {cells.map((d, i) => {
                    const daySessions = d ? (byDay[d] || []) : [];
                    return (
                        <div key={i} style={{
                            minHeight: "62px", borderRadius: "4px", padding: "0.3rem",
                            background: d == null ? "transparent" : daySessions.length ? bg : "var(--parchment)",
                            border: d == null ? "none" : `1px solid ${daySessions.length ? color + "55" : "var(--parchment-shadow)"}`,
                            outline: d && isToday(d) ? `2px solid ${color}` : "none"
                        }}>
                            {d != null && (
                                <>
                                    <div style={{ fontSize: "max(0.7rem, var(--fs-min))", color: "var(--ink-faded)", marginBottom: "0.15rem" }}>{d}</div>
                                    {daySessions.map(s => (
                                        <button
                                            key={s._id}
                                            onClick={() => onSelectSession(s)}
                                            title={s.title}
                                            style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", padding: "0.05rem 0", cursor: "pointer", color, fontWeight: 700, fontSize: "max(0.7rem, var(--fs-min))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                                        >
                                            ▸ {s.title}
                                        </button>
                                    ))}
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            {sessions.length === 0 && (
                <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem", marginTop: "0.85rem" }}>Aún no hay sesiones con fecha asignada — añade una fecha al crear o editar una sesión para verla aquí.</p>
            )}
        </div>
    );
}

// ─── Línea temporal de la campaña ─────────────────────────────────────────────
// Encadena las entradas de tipo "diario" de todas las sesiones en orden cronológico.

function TimelinePanel({ campaign, color, onSelectSession }) {
    const entries = [];
    (campaign.sessions || []).forEach(session => {
        (session.log || []).forEach(entry => {
            if (entry.kind === "diary") entries.push({ entry, session });
        });
    });
    entries.sort((a, b) => new Date(a.entry.createdAt) - new Date(b.entry.createdAt));

    if (entries.length === 0) {
        return <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Aún no hay entradas de diario. Añade narraciones de tipo "📖 Diario" en el log de las sesiones para construir la línea temporal de la campaña.</p>;
    }

    return (
        <div>
            <p style={{ ...hint, marginBottom: "1.1rem" }}>{entries.length} entrada{entries.length !== 1 ? "s" : ""} de diario, encadenadas en orden cronológico.</p>
            <div style={{ position: "relative", paddingLeft: "1.5rem", borderLeft: `2px solid ${color}55` }}>
                {entries.map(({ entry, session }, i) => (
                    <div key={entry._id} style={{ position: "relative", marginBottom: i === entries.length - 1 ? 0 : "1.2rem" }}>
                        <span style={{ position: "absolute", left: "-1.97rem", top: "0.2rem", width: "0.7rem", height: "0.7rem", borderRadius: "50%", background: color, border: "2px solid var(--parchment)" }} />
                        <div style={{ fontSize: "max(0.72rem, var(--fs-min))", color: "var(--ink-faded)", marginBottom: "0.2rem" }}>
                            {new Date(entry.createdAt).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" })}
                            {" · "}
                            <button onClick={() => onSelectSession(session)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color, fontWeight: 700, textDecoration: "underline dotted", textUnderlineOffset: "2px", fontSize: "inherit" }}>
                                {session.title}
                            </button>
                        </div>
                        <p style={{ margin: 0, fontSize: "max(0.88rem, var(--fs-min))", whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{entry.content}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

// ─── Plantillas de encuentro reutilizables ────────────────────────────────────

function TemplatesPanel({ campaign, onChanged, onError, onFlash }) {
    const [showForm, setShowForm]   = useState(false);
    const [form, setForm]           = useState({ name: "", monsterIds: [] });
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving]       = useState(false);

    const templates = campaign.encounterTemplates || [];

    const openCreate = () => { setForm({ name: "", monsterIds: [] }); setEditingId(null); setShowForm(true); };
    const openEdit = (t) => {
        setForm({ name: t.name, monsterIds: (t.monsters || []).map(m => (m._id || m).toString()) });
        setEditingId(t._id);
        setShowForm(true);
    };

    const submit = async (e) => {
        e.preventDefault();
        if (!form.name.trim()) return;
        setSaving(true);
        try {
            if (editingId) {
                await campaignsApi.updateEncounterTemplate(campaign._id, editingId, { name: form.name, monsterIds: form.monsterIds });
                onFlash("Plantilla actualizada");
            } else {
                await campaignsApi.addEncounterTemplate(campaign._id, { name: form.name, monsterIds: form.monsterIds });
                onFlash("Plantilla creada");
            }
            setShowForm(false);
            setEditingId(null);
            onChanged();
        } catch (e) { onError(e.message); }
        finally { setSaving(false); }
    };

    const remove = async (t) => {
        if (!confirm(`¿Eliminar la plantilla "${t.name}"?`)) return;
        try {
            await campaignsApi.removeEncounterTemplate(campaign._id, t._id);
            onFlash("Plantilla eliminada");
            onChanged();
        } catch (e) { onError(e.message); }
    };

    return (
        <div>
            <p style={hint}>Guarda combinaciones de monstruos habituales (p. ej. "3 acólitos + 1 sacerdote") para reutilizarlas al registrar encuentros en el log de las sesiones.</p>

            {!showForm && (
                <div style={{ display: "flex", justifyContent: "flex-end", margin: "0.5rem 0 0.75rem" }}>
                    <button className="btn btn-primary btn-small" onClick={openCreate}>+ Nueva plantilla</button>
                </div>
            )}

            {showForm && (
                <form onSubmit={submit} className="scroll-card" style={{ padding: "1rem", marginBottom: "1rem", background: "rgba(0,0,0,0.03)" }}>
                    <label style={lbl}>Nombre</label>
                    <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="P. ej. Emboscada de bandidos" style={{ width: "100%", marginBottom: "0.6rem" }} required />
                    <MonsterPicker value={form.monsterIds} onChange={ids => setForm(f => ({ ...f, monsterIds: ids }))} campaignMonsters={campaign.monsters || []} />
                    <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.5rem" }}>
                        <button className="btn btn-primary btn-small" disabled={saving}>{editingId ? "Guardar cambios" : "Crear plantilla"}</button>
                        <button type="button" className="btn btn-small" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancelar</button>
                    </div>
                </form>
            )}

            {templates.length === 0 ? (
                <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Aún no hay plantillas guardadas.</p>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "0.6rem" }}>
                    {templates.map(t => (
                        <div key={t._id} style={{ background: "var(--parchment)", border: "1px solid var(--parchment-shadow)", borderLeft: "3px solid var(--gold)", borderRadius: "4px", padding: "0.65rem 0.85rem" }}>
                            <div style={{ fontWeight: 700, fontSize: "max(0.88rem, var(--fs-min))", marginBottom: "0.25rem" }}>{t.name}</div>
                            <div style={{ fontSize: "max(0.78rem, var(--fs-min))", color: "var(--ink-faded)", marginBottom: "0.5rem" }}>
                                {(t.monsters || []).length === 0 ? "Sin monstruos" : (t.monsters || []).map(m => m?.name).filter(Boolean).join(", ")}
                            </div>
                            <div style={{ display: "flex", gap: "0.3rem" }}>
                                <button className="btn btn-small" onClick={() => openEdit(t)}><IconEdit /> Editar</button>
                                <button className="btn btn-small btn-danger" onClick={() => remove(t)}>× Eliminar</button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// ─── Encuestas de disponibilidad (vista DM) ───────────────────────────────────

function PollsPanel({ campaign, color, bg, onChanged, onError, onFlash }) {
    const [showForm, setShowForm] = useState(false);
    const [title, setTitle]       = useState("");
    const [dates, setDates]       = useState([""]);
    const [saving, setSaving]     = useState(false);

    const polls = [...(campaign.availabilityPolls || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const openCreate = () => { setTitle(""); setDates([""]); setShowForm(true); };
    const updateDate = (i, v)   => setDates(ds => ds.map((d, idx) => idx === i ? v : d));
    const addDateField = ()     => setDates(ds => [...ds, ""]);
    const removeDateField = (i) => setDates(ds => ds.filter((_, idx) => idx !== i));

    const submit = async (e) => {
        e.preventDefault();
        const validDates = dates.map(d => d.trim()).filter(Boolean);
        if (!validDates.length) return;
        setSaving(true);
        try {
            await campaignsApi.addPoll(campaign._id, { title: title.trim() || undefined, dates: validDates });
            onFlash("Encuesta creada");
            setShowForm(false);
            onChanged();
        } catch (e) { onError(e.message); }
        finally { setSaving(false); }
    };

    const close = async (poll) => {
        try {
            await campaignsApi.closePoll(campaign._id, poll._id);
            onFlash("Encuesta cerrada");
            onChanged();
        } catch (e) { onError(e.message); }
    };

    const remove = async (poll) => {
        if (!confirm(`¿Eliminar la encuesta "${poll.title}"?`)) return;
        try {
            await campaignsApi.removePoll(campaign._id, poll._id);
            onFlash("Encuesta eliminada");
            onChanged();
        } catch (e) { onError(e.message); }
    };

    return (
        <div>
            <p style={hint}>Propón fechas para la próxima sesión y deja que tus aventureros voten cuál les viene mejor desde su vista de campaña.</p>

            {!showForm && (
                <div style={{ display: "flex", justifyContent: "flex-end", margin: "0.5rem 0 0.75rem" }}>
                    <button className="btn btn-primary btn-small" onClick={openCreate}>+ Nueva encuesta</button>
                </div>
            )}

            {showForm && (
                <form onSubmit={submit} className="scroll-card" style={{ padding: "1rem", marginBottom: "1rem", background: "rgba(0,0,0,0.03)" }}>
                    <label style={lbl}>Título (opcional)</label>
                    <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="¿Cuándo jugamos la próxima sesión?" style={{ width: "100%", marginBottom: "0.6rem" }} />
                    <label style={lbl}>Fechas propuestas</label>
                    {dates.map((d, i) => (
                        <div key={i} style={{ display: "flex", gap: "0.3rem", marginBottom: "0.3rem" }}>
                            <input type="date" value={d} onChange={e => updateDate(i, e.target.value)} style={{ flex: 1 }} />
                            {dates.length > 1 && <button type="button" className="btn btn-small btn-danger" onClick={() => removeDateField(i)}>×</button>}
                        </div>
                    ))}
                    <button type="button" className="btn btn-small" onClick={addDateField} style={{ marginBottom: "0.6rem" }}>+ Añadir fecha</button>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                        <button className="btn btn-primary btn-small" disabled={saving}>Crear encuesta</button>
                        <button type="button" className="btn btn-small" onClick={() => setShowForm(false)}>Cancelar</button>
                    </div>
                </form>
            )}

            {polls.length === 0 ? (
                <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Aún no has creado ninguna encuesta de disponibilidad.</p>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                    {polls.map(poll => {
                        const totalVotes = poll.options.reduce((s, o) => s + (o.votes?.length || 0), 0);
                        const maxVotes   = Math.max(1, ...poll.options.map(o => o.votes?.length || 0));
                        return (
                            <div key={poll._id} style={{ background: "var(--parchment)", border: "1px solid var(--parchment-shadow)", borderLeft: `3px solid ${poll.status === "open" ? color : "var(--ink-faded)"}`, borderRadius: "4px", padding: "0.7rem 0.9rem" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", marginBottom: "0.5rem" }}>
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{poll.title}</div>
                                        <span style={{ fontSize: "max(0.72rem, var(--fs-min))", color: poll.status === "open" ? color : "var(--ink-faded)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                                            ● {poll.status === "open" ? "Abierta" : "Cerrada"} · {totalVotes} voto{totalVotes !== 1 ? "s" : ""}
                                        </span>
                                    </div>
                                    <div style={{ display: "flex", gap: "0.3rem", flexShrink: 0 }}>
                                        {poll.status === "open" && <button className="btn btn-small" onClick={() => close(poll)}>Cerrar</button>}
                                        <button className="btn btn-small btn-danger" onClick={() => remove(poll)}>× Eliminar</button>
                                    </div>
                                </div>
                                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                                    {poll.options.map(opt => {
                                        const votes = opt.votes || [];
                                        return (
                                            <li key={opt._id} style={{ display: "grid", gridTemplateColumns: "100px 1fr auto", alignItems: "center", gap: "0.4rem", fontSize: "max(0.85rem, var(--fs-min))" }}>
                                                <span style={{ color: "var(--ink)" }}>{new Date(opt.date).toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}</span>
                                                <span style={{ display: "flex", alignItems: "center", gap: "0.4rem", minWidth: 0 }}>
                                                    <BarTrack value={votes.length} max={maxVotes} color={color} />
                                                    {votes.length > 0 && (
                                                        <span style={{ color: "var(--ink-faded)", fontSize: "max(0.75rem, var(--fs-min))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={votes.map(v => v.name).join(", ")}>
                                                            {votes.map(v => v.name).join(", ")}
                                                        </span>
                                                    )}
                                                </span>
                                                <span style={{ color, fontWeight: 700 }}>{votes.length}</span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// ─── Notas compartidas con jugadores ──────────────────────────────────────────

function SharedNotesPanel({ campaign, onChanged, onError, onFlash }) {
    const [adding, setAdding] = useState(false);

    const addCard = async () => {
        setAdding(true);
        try {
            await campaignsApi.addSharedNote(campaign._id, { content: "" });
            onChanged();
        } catch (e) { onError(e.message); }
        finally { setAdding(false); }
    };

    const cards = campaign.sharedNotes || [];

    return (
        <div>
            <p style={hint}>Estas notas son visibles para todos los aventureros que participan en la campaña — úsalas para compartir resúmenes, pistas o avisos.</p>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0.5rem 0 0.75rem" }}>
                <p style={{ margin: 0, fontSize: "max(0.82rem, var(--fs-min))", color: "var(--ink-faded)" }}>
                    {cards.length} nota{cards.length !== 1 ? "s" : ""} compartida{cards.length !== 1 ? "s" : ""}
                </p>
                <button className="btn btn-primary btn-small" onClick={addCard} disabled={adding}>+ Nueva nota</button>
            </div>

            {cards.length === 0 && (
                <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem" }}>Sin notas compartidas todavía.</p>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "0.6rem", alignItems: "start" }}>
                {cards.map(note => (
                    <SharedNoteCard key={note._id} note={note} campaignId={campaign._id} onDeleted={onChanged} onError={onError} onFlash={onFlash} />
                ))}
            </div>
        </div>
    );
}

function SharedNoteCard({ note, campaignId, onDeleted, onError, onFlash }) {
    const [content,      setContent]      = useState(note.content);
    const [savedContent, setSavedContent] = useState(note.content);
    const [editing,      setEditing]      = useState(!note.content);
    const [saving,       setSaving]       = useState(false);
    const dirty = content !== savedContent;

    const save = async () => {
        setSaving(true);
        try {
            await campaignsApi.updateSharedNote(campaignId, note._id, { content });
            setSavedContent(content);
            setEditing(false);
            onFlash("Nota guardada");
        } catch (e) { onError(e.message); }
        finally { setSaving(false); }
    };

    const cancel = () => { setContent(savedContent); setEditing(false); };

    const remove = async () => {
        if (!confirm("¿Eliminar esta nota compartida?")) return;
        try {
            await campaignsApi.removeSharedNote(campaignId, note._id);
            onDeleted();
        } catch (e) { onError(e.message); }
    };

    return (
        <div
            style={{ background: "var(--parchment)", border: "1px solid var(--parchment-shadow)", borderLeft: "3px solid var(--gold-bright)", borderRadius: "4px", padding: "0.7rem 0.85rem", display: "flex", flexDirection: "column", gap: "0.4rem", cursor: editing ? "default" : "pointer" }}
            onClick={!editing ? () => setEditing(true) : undefined}
        >
            {editing ? (
                <textarea
                    autoFocus
                    value={content}
                    onChange={e => setContent(e.target.value)}
                    rows={5}
                    placeholder="Escribe una nota visible para tus aventureros…"
                    onClick={e => e.stopPropagation()}
                    style={{ width: "100%", minWidth: 0, boxSizing: "border-box", resize: "vertical", background: "transparent", border: "none", outline: "none", fontSize: "max(0.85rem, var(--fs-min))", lineHeight: 1.6, color: "var(--ink)", fontFamily: "inherit", padding: 0 }}
                />
            ) : (
                <div style={{ minHeight: "4rem", fontSize: "max(0.85rem, var(--fs-min))", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word", color: content ? "var(--ink)" : "var(--ink-faded)" }}>
                    {content || "Haz clic para escribir…"}
                </div>
            )}

            {editing && (
                <div style={{ borderTop: "1px dashed var(--parchment-shadow)", paddingTop: "0.4rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                    <div style={{ display: "flex", gap: "0.3rem" }}>
                        <button className="btn btn-small btn-primary" style={{ flex: 1, fontSize: "max(0.75rem, var(--fs-min))" }} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); save(); }} disabled={!dirty || saving}>
                            {saving ? "Guardando" : "Guardar"}
                        </button>
                        <button className="btn btn-small" style={{ flex: 1, fontSize: "max(0.75rem, var(--fs-min))" }} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); cancel(); }}>Cancelar</button>
                    </div>
                    <button className="btn btn-small btn-danger" style={{ fontSize: "max(0.75rem, var(--fs-min))" }} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); remove(); }}>Eliminar</button>
                </div>
            )}
        </div>
    );
}

// ─── Vista de sesión con log ──────────────────────────────────────────────────

function SessionView({ campaign, colorIndex, session, onBack, onChanged, onError, onFlash }) {
    const navigate = useNavigate();
    const [logKind, setLogKind]         = useState("note");
    const [logContent, setLogContent]   = useState("");
    const [logMonsters, setLogMonsters] = useState([]);
    const [adding, setAdding]         = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    const [monsterPopup, setMonsterPopup] = useState(null);
    const [logSearch, setLogSearch]     = useState("");
    const [logKindFilter, setLogKindFilter] = useState("all"); // "all" | "diary" | "note" | "encounter"

    const useTemplate = (templateId) => {
        if (!templateId) return;
        const tpl = (campaign.encounterTemplates || []).find(t => t._id === templateId);
        if (!tpl) return;
        setLogMonsters((tpl.monsters || []).map(m => (m._id || m).toString()));
    };

    const log = [...(session.log || [])].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    const filteredLog = log.filter(entry => {
        if (logKindFilter !== "all" && entry.kind !== logKindFilter) return false;
        if (logSearch.trim()) {
            const q = logSearch.trim().toLowerCase();
            const monsterNames = (entry.monsters?.length ? entry.monsters.map(m => m?.name) : entry.monsterNames || []).filter(Boolean);
            const haystack = [entry.content, ...monsterNames].join(" ").toLowerCase();
            if (!haystack.includes(q)) return false;
        }
        return true;
    });

    const addEntry = async () => {
        if (logKind !== "encounter" && !logContent.trim()) return;
        if (logKind === "encounter" && !logMonsters.length && !logContent.trim()) return;
        setAdding(true);
        try {
            await campaignsApi.addLogEntry(campaign._id, session._id, {
                kind: logKind,
                content: logContent,
                monsterIds: logKind === "encounter" ? logMonsters : []
            });
            setLogContent("");
            setLogMonsters([]);
            onChanged();
            onFlash("Entrada añadida");
        } catch (e) { onError(e.message); }
        finally { setAdding(false); }
    };

    const saveEdit = async () => {
        try {
            await campaignsApi.updateLogEntry(campaign._id, session._id, editingEntry._id, { content: editingEntry.content });
            setEditingEntry(null);
            onChanged();
            onFlash("Entrada actualizada");
        } catch (e) { onError(e.message); }
    };

    const deleteEntry = async (entryId) => {
        if (!confirm("¿Eliminar esta entrada del log?")) return;
        try {
            await campaignsApi.removeLogEntry(campaign._id, session._id, entryId);
            onChanged();
            onFlash("Entrada eliminada");
        } catch (e) { onError(e.message); }
    };

    const sessions = [...(campaign.sessions || [])].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const sessionIndex = sessions.findIndex(s => s._id === session._id);
    const { color: sessionColor, bg: sessionBg } = campaignColor(colorIndex);

    return (
        <>
        <div className="scroll-card" style={{ padding: "1.4rem", borderTop: `4px solid ${sessionColor}` }}>
            {/* Cabecera sesión */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem" }}>
                <div>
                    <button className="btn btn-small" onClick={onBack} style={{ marginBottom: "0.4rem", borderColor: sessionColor, color: sessionColor }}>← {campaign.name}</button>
                    <h2 style={{ margin: 0, fontSize: "1.1rem", color: sessionColor }}>
                        Sesión {sessionIndex + 1}: {session.title}
                    </h2>
                    {session.date && <p style={{ margin: "0.15rem 0 0", fontSize: "max(0.8rem, var(--fs-min))", color: "var(--ink-faded)" }}>{new Date(session.date).toLocaleDateString("es-ES")}</p>}
                    {session.summary && <p style={{ margin: "0.4rem 0 0", fontSize: "max(0.85rem, var(--fs-min))", color: "var(--ink-faded)" }}>{session.summary}</p>}
                    <button className="btn btn-primary" style={{ marginTop: "0.6rem" }}
                        onClick={() => navigate(`/campaigns/${campaign._id}/sessions/${session._id}/play`)}>
                        ⚔️ Abrir sala
                    </button>
                </div>
            </div>

            {/* Formulario nueva entrada */}
            <div className="scroll-card" style={{ padding: "1rem", marginBottom: "1.25rem", background: "rgba(0,0,0,0.03)" }}>
                <p style={{ margin: "0 0 0.6rem", fontWeight: 600, fontSize: "max(0.85rem, var(--fs-min))", textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--ink-faded)" }}>
                    Añadir al log
                </p>
                <div style={{ display: "flex", gap: "0.4rem", marginBottom: "0.6rem", flexWrap: "wrap" }}>
                    {Object.entries(LOG_KIND_LABEL).map(([k, label]) => (
                        <button
                            key={k}
                            className="btn btn-small"
                            style={{ fontWeight: logKind === k ? 700 : 400, opacity: logKind === k ? 1 : 0.6, borderColor: logKind === k ? sessionColor : undefined }}
                            onClick={() => setLogKind(k)}
                        >
                            {LOG_KIND_ICON[k]} {label}
                        </button>
                    ))}
                </div>

                {logKind === "encounter" && (
                    <>
                        {(campaign.encounterTemplates || []).length > 0 && (
                            <div style={{ marginBottom: "0.5rem" }}>
                                <label style={lbl}>Usar plantilla guardada</label>
                                <select defaultValue="" onChange={e => { useTemplate(e.target.value); e.target.value = ""; }} style={{ width: "100%" }}>
                                    <option value="" disabled>Selecciona una plantilla…</option>
                                    {campaign.encounterTemplates.map(t => (
                                        <option key={t._id} value={t._id}>{t.name} ({(t.monsters || []).length} monstruo{(t.monsters || []).length !== 1 ? "s" : ""})</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <MonsterPicker
                            value={logMonsters}
                            onChange={setLogMonsters}
                            campaignMonsters={campaign.monsters || []}
                        />
                    </>
                )}

                <textarea
                    value={logContent}
                    onChange={e => setLogContent(e.target.value)}
                    rows={logKind === "diary" ? 4 : 2}
                    placeholder={
                        logKind === "diary"     ? "Narra lo que ha sucedido en la sesión…" :
                        logKind === "encounter" ? "Descripción del encuentro, resultado…"  :
                        "Apunte rápido, recordatorio…"
                    }
                    style={{ width: "100%", resize: "vertical" }}
                    onKeyDown={e => { if (e.key === "Enter" && e.ctrlKey) addEntry(); }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem" }}>
                    <span style={{ fontSize: "max(0.75rem, var(--fs-min))", color: "var(--ink-faded)" }}>Ctrl+Enter para añadir</span>
                    <button className="btn btn-primary" onClick={addEntry} disabled={adding}>
                        {adding ? "Añadiendo…" : `+ ${LOG_KIND_LABEL[logKind]}`}
                    </button>
                </div>
            </div>

            {/* Log */}
            {log.length === 0 ? (
                <p style={{ color: "var(--ink-faded)", fontSize: "0.9rem", textAlign: "center" }}>El log está vacío. Añade la primera entrada.</p>
            ) : (
                <>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center", marginBottom: "0.75rem" }}>
                        <input
                            type="text"
                            value={logSearch}
                            onChange={e => setLogSearch(e.target.value)}
                            placeholder="🔍 Buscar en el log…"
                            style={{ flex: "1 1 180px", minWidth: 0 }}
                        />
                        <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                            {[["all", "Todo"], ...Object.entries(LOG_KIND_LABEL)].map(([k, label]) => (
                                <button
                                    key={k}
                                    className="btn btn-small"
                                    style={{ fontWeight: logKindFilter === k ? 700 : 400, opacity: logKindFilter === k ? 1 : 0.55, borderColor: logKindFilter === k ? sessionColor : undefined, color: logKindFilter === k ? sessionColor : undefined }}
                                    onClick={() => setLogKindFilter(k)}
                                >
                                    {LOG_KIND_ICON[k] ? `${LOG_KIND_ICON[k]} ` : ""}{label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filteredLog.length === 0 ? (
                        <p style={{ color: "var(--ink-faded)", fontSize: "max(0.88rem, var(--fs-min))", textAlign: "center" }}>Ninguna entrada coincide con la búsqueda o el filtro.</p>
                    ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                    {filteredLog.map(entry => (
                        <div key={entry._id} style={{ borderLeft: `3px solid ${entry.kind === "diary" ? "var(--gold)" : entry.kind === "encounter" ? "var(--blood)" : "var(--parchment-shadow)"}`, paddingLeft: "0.85rem", position: "relative" }}>
                            {editingEntry?._id === entry._id ? (
                                <div>
                                    <textarea
                                        value={editingEntry.content}
                                        onChange={e => setEditingEntry(p => ({ ...p, content: e.target.value }))}
                                        rows={3}
                                        style={{ width: "100%", resize: "vertical" }}
                                        autoFocus
                                    />
                                    <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.3rem" }}>
                                        <button className="btn btn-small btn-primary" onClick={saveEdit}>Guardar</button>
                                        <button className="btn btn-small" onClick={() => setEditingEntry(null)}>Cancelar</button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                                        <div style={{ flex: 1 }}>
                                            <span style={{ fontSize: "max(0.72rem, var(--fs-min))", color: "var(--ink-faded)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                                {LOG_KIND_ICON[entry.kind]} {LOG_KIND_LABEL[entry.kind]}
                                                {" · "}
                                                {new Date(entry.createdAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}
                                            </span>
                                            {entry.kind === "encounter" && (() => {
                                                const monsters = entry.monsters?.filter(Boolean) ?? [];
                                                const legacy   = entry.monster;
                                                const legacyNm = entry.monsterName;
                                                if (!monsters.length && !legacy && !legacyNm) return null;
                                                const monsterBtn = (m) => (
                                                    <span key={m._id} style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                                                        <button onClick={() => setMonsterPopup(m._id)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--blood)", fontWeight: 600, fontSize: "inherit", textDecoration: "underline dotted", textUnderlineOffset: "3px" }} title="Ver stat block">
                                                            ⚔️ {m.name}
                                                        </button>
                                                        {m.challengeRating && <span style={{ fontWeight: 400, color: "var(--ink-faded)", fontSize: "0.8em" }}>CR {m.challengeRating}</span>}
                                                    </span>
                                                );
                                                return (
                                                    <div style={{ margin: "0.15rem 0 0", fontSize: "max(0.85rem, var(--fs-min))", fontWeight: 600, display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                                                        {monsters.length
                                                            ? monsters.map(m => monsterBtn(m))
                                                            : legacy?._id
                                                                ? monsterBtn(legacy)
                                                                : <span style={{ color: "var(--blood)" }}>⚔️ {legacyNm}</span>
                                                        }
                                                    </div>
                                                );
                                            })()}
                                            {entry.content && <p style={{ margin: "0.2rem 0 0", fontSize: "max(0.88rem, var(--fs-min))", whiteSpace: "pre-wrap" }}>{entry.content}</p>}
                                        </div>
                                        <div style={{ display: "flex", gap: "0.25rem", flexShrink: 0 }}>
                                            {entry.kind !== "encounter" && (
                                                <button className="btn btn-small" style={{ padding: "0.15rem 0.4rem" }} onClick={() => setEditingEntry({ _id: entry._id, content: entry.content || "" })}><IconEdit /></button>
                                            )}
                                            <button className="btn btn-small" style={{ padding: "0.15rem 0.4rem", color: "var(--blood)" }} onClick={() => deleteEntry(entry._id)}>✕</button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                </div>
                    )}
                </>
            )}
        </div>

        {monsterPopup && (
            <MonsterStatModal monsterId={monsterPopup} onClose={() => setMonsterPopup(null)} />
        )}
        </>
    );
}

// ─── Formulario de sesión ─────────────────────────────────────────────────────

function SessionForm({ form, setForm, editingId, participants, onSubmit, onCancel }) {
    const set = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

    const toggleAttendee = (charId) => {
        setForm(p => {
            const id = charId.toString();
            const has = p.attendees.includes(id);
            return { ...p, attendees: has ? p.attendees.filter(a => a !== id) : [...p.attendees, id] };
        });
    };

    return (
        <div style={{ background: "rgba(0,0,0,0.04)", borderRadius: "6px", padding: "1rem", marginBottom: "0.75rem" }}>
            <form onSubmit={onSubmit}>
                <div className="form-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.7rem" }}>
                    <div style={{ gridColumn: "1/-1" }}>
                        <label style={lbl}>Título *</label>
                        <input type="text" value={form.title} onChange={set("title")} required placeholder="La llegada al pueblo…" style={{ width: "100%" }} />
                    </div>
                    <div>
                        <label style={lbl}>Fecha</label>
                        <input type="date" value={form.date} onChange={set("date")} style={{ width: "100%" }} />
                    </div>
                    <div>
                        <label style={lbl}>Duración (minutos)</label>
                        <input type="number" min="0" step="5" value={form.duration} onChange={set("duration")} placeholder="180" style={{ width: "100%" }} />
                    </div>
                    <div style={{ gridColumn: "1/-1" }}>
                        <label style={lbl}>Resumen</label>
                        <input type="text" value={form.summary} onChange={set("summary")} placeholder="Breve descripción…" style={{ width: "100%" }} />
                    </div>
                </div>

                {participants.length > 0 && (
                    <div style={{ marginTop: "0.7rem" }}>
                        <label style={lbl}>Asistentes</label>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                            {participants.map(p => {
                                const charId = (p.character?._id || p.character || "").toString();
                                const name   = p.character?.name || p.characterName || "Personaje";
                                const active = form.attendees.includes(charId);
                                return (
                                    <button
                                        type="button"
                                        key={charId}
                                        onClick={() => toggleAttendee(charId)}
                                        className="btn btn-small"
                                        style={{ opacity: active ? 1 : 0.5, fontWeight: active ? 700 : 400 }}
                                    >
                                        {active ? "✓ " : ""}{name}
                                    </button>
                                );
                            })}
                        </div>
                        <p style={hint}>Marca quiénes estuvieron presentes para llevar el registro de asistencia.</p>
                    </div>
                )}

                <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem" }}>
                    <button type="submit" className="btn btn-primary">{editingId ? "Guardar" : "Crear sesión"}</button>
                    <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
                </div>
            </form>
        </div>
    );
}

// ─── Selector de monstruo con filtros y buscador ─────────────────────────────

function MonsterPicker({ value, onChange, campaignMonsters }) {
    const FILTERS = [["campaign", "Campaña"], ["mine", "Míos"], ["srd", "SRD"], ["all", "Todos"]];
    const [filter, setFilter]           = useState("campaign");
    const [search, setSearch]           = useState("");
    const [apiMonsters, setApiMonsters] = useState([]);
    const [loading, setLoading]         = useState(false);

    useEffect(() => {
        if (filter === "campaign") return;
        setLoading(true);
        const params = filter === "all" ? {} : { source: filter };
        monstersApi.list(params)
            .then(setApiMonsters)
            .catch(() => {})
            .finally(() => setLoading(false));
    }, [filter]);

    const allKnown = [...campaignMonsters, ...apiMonsters];
    const source   = filter === "campaign" ? campaignMonsters : apiMonsters;
    const filtered = search.trim()
        ? source.filter(m => m.name.toLowerCase().includes(search.toLowerCase()))
        : source;

    const add    = (m) => { if (!value.includes(m._id)) onChange([...value, m._id]); };
    const remove = (id) => onChange(value.filter(v => v !== id));

    return (
        <div style={{ marginBottom: "0.5rem" }}>
            <label style={lbl}>Enemigos del encuentro</label>

            {/* Tags de monstruos seleccionados */}
            {value.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", marginBottom: "0.5rem" }}>
                    {value.map(id => {
                        const m = allKnown.find(x => x._id === id);
                        return (
                            <span key={id} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: "0.2rem 0.6rem", background: "rgba(139,0,0,0.12)", border: "1px solid rgba(139,0,0,0.25)", borderRadius: "4px", fontSize: "max(0.83rem, var(--fs-min))" }}>
                                ⚔️ {m?.name ?? "Monstruo"}
                                <button style={{ background: "none", border: "none", cursor: "pointer", padding: 0, lineHeight: 1, color: "var(--blood)", fontSize: "1rem" }} onClick={() => remove(id)}>×</button>
                            </span>
                        );
                    })}
                </div>
            )}

            {/* Filtros */}
            <div style={{ display: "flex", gap: "0.3rem", marginBottom: "0.4rem", flexWrap: "wrap" }}>
                {FILTERS.map(([f, label]) => (
                    <button key={f} className="btn btn-small" style={{ opacity: filter === f ? 1 : 0.5, fontWeight: filter === f ? 700 : 400 }} onClick={() => setFilter(f)}>
                        {label}
                    </button>
                ))}
            </div>

            <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar y añadir enemigos…" style={{ width: "100%", marginBottom: "0.3rem" }} />

            <ul style={{ listStyle: "none", padding: 0, marginTop: 0, border: "1px solid var(--parchment-shadow)", borderRadius: "4px", overflow: "hidden", maxHeight: "160px", overflowY: "auto" }}>
                {loading ? (
                    <li style={{ padding: "0.45rem 0.75rem", color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))" }}>Cargando…</li>
                ) : filtered.length === 0 ? (
                    <li style={{ padding: "0.45rem 0.75rem", color: "var(--ink-faded)", fontSize: "max(0.85rem, var(--fs-min))" }}>
                        {filter === "campaign" ? "Sin monstruos en el pool de esta campaña." : "Sin resultados."}
                    </li>
                ) : filtered.map(m => {
                    const selected = value.includes(m._id);
                    return (
                        <li
                            key={m._id}
                            onClick={() => selected ? remove(m._id) : add(m)}
                            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.45rem 0.75rem", borderBottom: "1px solid var(--parchment-shadow)", cursor: "pointer", background: selected ? "rgba(139,0,0,0.07)" : undefined }}
                        >
                            <span style={{ fontSize: "max(0.88rem, var(--fs-min))" }}>{selected ? "✓ " : ""}{m.name}</span>
                            <span style={{ color: "var(--ink-faded)", fontSize: "max(0.78rem, var(--fs-min))" }}>CR {m.challengeRating}</span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

// ─── Modal stat block de monstruo ────────────────────────────────────────────

function MonsterStatModal({ monsterId, onClose }) {
    const [monster, setMonster] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError]     = useState("");

    useEffect(() => {
        setLoading(true);
        setError("");
        monstersApi.get(monsterId)
            .then(setMonster)
            .catch(e => setError(e.message))
            .finally(() => setLoading(false));
    }, [monsterId]);

    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const abil = (m, key) => {
        const v = m.abilityScores?.[key] ?? 10;
        const mod = Math.floor((v - 10) / 2);
        return `${v} (${mod >= 0 ? "+" : ""}${mod})`;
    };

    return (
        <div className="modal-overlay modal-overlay--form" onClick={onClose}>
            <div className="modal-content modal-content--form" style={{ maxWidth: "600px" }} onClick={e => e.stopPropagation()}>
                <div style={{ padding: "1.5rem 2rem", borderBottom: "1px solid var(--parchment-shadow)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h2 style={{ margin: 0, fontSize: "1.2rem" }}>Stat Block</h2>
                    <button className="btn btn-small" onClick={onClose}>✕ Cerrar</button>
                </div>

                <div style={{ padding: "1.5rem 2rem", overflowY: "auto" }}>
                    {loading && <p style={{ color: "var(--ink-faded)" }}>Cargando…</p>}
                    {error   && <p style={{ color: "var(--blood)" }}>{error}</p>}
                    {monster && (
                        <>
                            {/* Cabecera */}
                            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start", marginBottom: "1rem" }}>
                                {monsterImage(monster) && (
                                    <img src={monsterImage(monster)} alt={monster.name}
                                        style={{ width: "72px", height: "72px", objectFit: "cover", borderRadius: "2px", border: "1px solid var(--ink-faded)", flexShrink: 0 }} />
                                )}
                                <div>
                                    <h3 style={{ margin: "0 0 0.3rem" }}>{monster.name}</h3>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", fontSize: "max(0.85rem, var(--fs-min))" }}>
                                        <span className="badge-tag">{monster.size}</span>
                                        {(() => {
                                            const { color, bg } = monsterTypeColor(monster.type);
                                            return (
                                                <span className="badge-tag" style={{ background: bg, color, border: `1px solid ${color}40` }}>
                                                    {monster.type}{monster.subtype ? ` (${monster.subtype})` : ""}
                                                </span>
                                            );
                                        })()}
                                        <span className="badge-tag" style={{ background: "rgba(160,32,32,0.15)" }}>CR {monster.challengeRating}</span>
                                        {monster.isPublic && <span className="badge-tag" style={{ background: "rgba(59,109,255,0.15)", color: "#3b6dff" }}>SRD</span>}
                                    </div>
                                    <p style={{ margin: "0.3rem 0 0", fontSize: "max(0.85rem, var(--fs-min))", color: "var(--ink-faded)" }}>{monster.alignment}</p>
                                </div>
                            </div>

                            {/* Defensas */}
                            <div style={{ fontSize: "0.9rem", lineHeight: 1.7, marginBottom: "1rem", borderTop: "1px dashed var(--parchment-shadow)", paddingTop: "0.75rem" }}>
                                <div><strong>Clase de armadura:</strong> {monster.armorClass}{monster.armorClassNote && ` (${monster.armorClassNote})`}</div>
                                <div><strong>Puntos de golpe:</strong> {monster.hitPoints?.average}{monster.hitPoints?.roll && ` (${monster.hitPoints.roll})`}</div>
                                <div><strong>Velocidad:</strong> {(monster.speed || []).join(", ") || "—"}</div>
                            </div>

                            {/* Atributos */}
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(50px, 1fr))", gap: "0.4rem", margin: "0.75rem 0 1rem", fontSize: "max(0.85rem, var(--fs-min))", textAlign: "center", borderTop: "1px dashed var(--parchment-shadow)", paddingTop: "0.75rem" }}>
                                {["strength","dexterity","constitution","intelligence","wisdom","charisma"].map(k => (
                                    <div key={k}>
                                        <div style={{ fontFamily: "var(--font-label)", fontSize: "max(0.68rem, var(--fs-min))", color: "var(--ink-faded)", textTransform: "uppercase" }}>{k.slice(0,3)}</div>
                                        <strong>{abil(monster, k)}</strong>
                                    </div>
                                ))}
                            </div>

                            {/* Sentidos y resistencias */}
                            <div style={{ fontSize: "max(0.85rem, var(--fs-min))", lineHeight: 1.7, marginBottom: "0.75rem" }}>
                                {monster.senses?.length > 0     && <div><strong>Sentidos:</strong> {monster.senses.join(", ")}, Percepción pasiva {monster.passivePerception}</div>}
                                {monster.languages?.length > 0  && <div><strong>Idiomas:</strong> {monster.languages.join(", ")}</div>}
                                {monster.damageResistances?.length > 0  && <div><strong>Resistencias:</strong> {monster.damageResistances.join(", ")}</div>}
                                {monster.damageImmunities?.length > 0   && <div><strong>Inmunidades:</strong> {monster.damageImmunities.join(", ")}</div>}
                                {monster.conditionImmunities?.length > 0 && <div><strong>Inmunidad a condiciones:</strong> {monster.conditionImmunities.join(", ")}</div>}
                            </div>

                            {/* Acciones */}
                            {monster.actions?.length > 0 && <MonsterActionsGroup actions={monster.actions} />}

                            {monster.spellcastingNote && (
                                <div style={{ marginTop: "1rem", padding: "0.6rem", background: "rgba(184,134,11,0.08)", borderLeft: "3px solid var(--gold)", borderRadius: "2px", fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>
                                    <strong>Lanzamiento de conjuros:</strong> {monster.spellcastingNote}
                                </div>
                            )}
                            {monster.description && (
                                <p style={{ marginTop: "1rem", fontStyle: "italic", fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>{monster.description}</p>
                            )}
                            {monster.dmNotes && (
                                <div style={{ marginTop: "1rem", padding: "0.6rem", background: "rgba(139,0,0,0.08)", borderLeft: "3px solid var(--blood)", borderRadius: "2px", fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>
                                    <strong>📝 Notas del DM:</strong><br />{monster.dmNotes}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

function MonsterActionsGroup({ actions }) {
    const grouped = {};
    for (const a of actions) {
        const k = a.kind || "action";
        if (!grouped[k]) grouped[k] = [];
        grouped[k].push(a);
    }
    const order  = ["trait","action","bonus","reaction","legendary","lair"];
    const titles = { trait:"Rasgos", action:"Acciones", bonus:"Acciones adicionales", reaction:"Reacciones", legendary:"Acciones legendarias", lair:"Acciones de guarida" };
    return (
        <>
            {order.filter(k => grouped[k]).map(k => (
                <div key={k} style={{ marginTop: "1rem" }}>
                    <h4 style={{ borderBottom: "1px solid var(--gold)", paddingBottom: "0.2rem", marginBottom: "0.4rem" }}>{titles[k]}</h4>
                    {grouped[k].map(a => (
                        <div key={a._id} style={{ marginBottom: "0.6rem", fontSize: "0.9rem" }}>
                            <strong>{a.name}.</strong>{" "}
                            {(a.attackBonus !== undefined && a.attackBonus !== null && a.attackBonus !== "") && (
                                <em>Ataque: {a.attackBonus >= 0 ? "+" : ""}{a.attackBonus} al golpe{a.reach && `, alcance ${a.reach}`}. Impacto: {a.damage}{a.damageType ? ` de daño ${a.damageType}` : ""}.</em>
                            )}{" "}
                            <span style={{ whiteSpace: "pre-wrap" }}>{a.description}</span>
                        </div>
                    ))}
                </div>
            ))}
        </>
    );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const emptyCampaignForm = () => ({ name: "", description: "", status: "planning", notes: "" });
const emptySessionForm  = () => ({ title: "", date: "", summary: "", duration: "", attendees: [] });
const lbl  = { display: "block", marginBottom: "0.25rem", fontWeight: 600, fontSize: "max(0.85rem, var(--fs-min))" };
const hint = { fontSize: "max(0.8rem, var(--fs-min))", color: "var(--ink-faded)", marginTop: "0.4rem" };
