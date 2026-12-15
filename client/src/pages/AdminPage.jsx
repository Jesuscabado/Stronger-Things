import { useEffect, useState } from "react";
import { adminApi } from "../api/admin.js";
import PageIntro from "../components/layout/PageIntro.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { FEATURES, featureById, hasFeature } from "../../../server/src/shared/features.js";

export default function AdminPage() {
    const { user: currentUser } = useAuth();
    const [users, setUsers]   = useState([]);
    const [stats, setStats]   = useState(null);
    const [loading, setLoading] = useState(true);
    const [error,   setError]   = useState("");
    const [success, setSuccess] = useState("");

    const load = async () => {
        try {
            setLoading(true);
            const [userList, statsData] = await Promise.all([
                adminApi.listUsers(),
                adminApi.stats()
            ]);
            setUsers(userList);
            setStats(statsData);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const flash = (msg) => {
        setSuccess(msg);
        setTimeout(() => setSuccess(""), 2500);
    };

    const handleToggleRole = async (u) => {
        const newRole = u.role === "admin" ? "user" : "admin";
        if (!confirm(`¿Cambiar a ${u.username} de "${u.role}" a "${newRole}"?`)) return;
        try { await adminApi.updateRole(u._id, newRole); flash("Rol actualizado"); load(); }
        catch (err) { setError(err.message); }
    };

    const handleToggleDM = async (u) => {
        const next = !u.isDM;
        if (!confirm(`¿${next ? "Asignar" : "Quitar"} rol DM a ${u.username}?`)) return;
        try { await adminApi.updateDM(u._id, next); flash(`Rol DM ${next ? "asignado" : "retirado"}`); load(); }
        catch (err) { setError(err.message); }
    };

    const handleToggleFeature = async (u, feature) => {
        const hasFeat = (u.features ?? []).includes(feature);
        const next    = !hasFeat;
        const { name } = featureById(feature);
        if (!confirm(`¿${next ? "Activar" : "Quitar"} «${name}» a ${u.username}?`)) return;
        try { await adminApi.updateFeature(u._id, feature, next); flash(`«${name}» ${next ? "activado" : "retirado"}`); load(); }
        catch (err) { setError(err.message); }
    };

    const handleDelete = async (u) => {
        if (!confirm(`¿Eliminar a ${u.username}? Se borrarán también todos sus personajes. Esta acción no se puede deshacer.`)) return;
        try { await adminApi.deleteUser(u._id); flash("Usuario eliminado"); load(); }
        catch (err) { setError(err.message); }
    };

    if (loading) return <div className="loading">Consultando los registros del Maestro...</div>;

    return (
        <div className="container">
            <PageIntro pageKey="admin" text="Panel de administración. Gestiona usuarios y sus roles (DM, admin), supervisa las estadísticas globales y administra el contenido del SRD como objetos, hechizos y monstruos." />
            <h1>Panel de administración</h1>

            {error   && <div className="alert">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            {/* ── Estadísticas ── */}
            {stats && (
                <div className="scroll-card" style={{ marginBottom: "1.5rem" }}>
                    <h2>Estadísticas</h2>
                    <div className="grid grid-3">
                        <StatBox value={stats.users}      label="Aventureros totales" color="var(--gold)" />
                        <StatBox value={stats.admins}     label="Administradores"     color="var(--blood)" />
                        <StatBox value={stats.dms}        label="Directores de juego" color="var(--gold)" />
                        <StatBox value={stats.characters} label="Personajes creados"  color="var(--ink)" />
                    </div>
                </div>
            )}

            {/* ── Lista de usuarios ── */}
            <div className="scroll-card">
                <h2>Usuarios</h2>
                {users.length === 0 ? (
                    <div className="empty">No hay usuarios.</div>
                ) : (
                    <div className="admin-users">
                        {users.map(u => (
                            <UserCard
                                key={u._id}
                                user={u}
                                isMe={u._id === currentUser._id}
                                onToggleRole={handleToggleRole}
                                onToggleDM={handleToggleDM}
                                onToggleFeature={handleToggleFeature}
                                onDelete={handleDelete}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function StatBox({ value, label, color }) {
    return (
        <div style={{ textAlign: "center", padding: "1rem" }}>
            <div style={{ fontSize: "2.5rem", fontFamily: "var(--font-label)", color }}>{value}</div>
            <div style={{ color: "var(--ink-faded)", fontFamily: "var(--font-label)", textTransform: "uppercase", fontSize: "max(0.85rem, var(--fs-min))" }}>{label}</div>
        </div>
    );
}

function UserCard({ user: u, isMe, onToggleRole, onToggleDM, onToggleFeature, onDelete }) {
    const active  = u.features ?? [];
    const isAdmin = u.role === "admin";

    return (
        <div className="admin-user-card">
            {/* Info */}
            <div className="admin-user-card__info">
                <div className="admin-user-card__name">
                    <span style={{ fontFamily: "var(--font-label)", fontWeight: 600 }}>{u.username}</span>
                    {isMe && <span className="admin-badge admin-badge--gold">tú</span>}
                    <span className={`admin-badge ${isAdmin ? "admin-badge--blood" : "admin-badge--faded"}`}>
                        {u.role}
                    </span>
                    {u.isDM && <span className="admin-badge admin-badge--gold">DM</span>}
                    {!isAdmin && FEATURES.filter(f => hasFeature(u, f.id)).map(f => (
                        <span key={f.id} className="admin-badge admin-badge--purple">{f.name}</span>
                    ))}
                </div>
                <div className="admin-user-card__email">{u.email}</div>
                <div className="admin-user-card__date">
                    Registrado {new Date(u.createdAt).toLocaleDateString("es-ES")}
                </div>
            </div>

            {/* Acciones — grid 2 columnas */}
            <div className="admin-user-card__actions">
                <button
                    className="btn btn-small"
                    onClick={() => onToggleRole(u)}
                    disabled={isMe}
                    title={isAdmin ? "Quitar rol de administrador y convertir en usuario normal" : "Convertir en administrador con acceso total"}
                >
                    {isAdmin ? "↓ Degradar" : "↑ Promover"}
                </button>

                <button
                    className="btn btn-small"
                    onClick={() => onToggleDM(u)}
                    disabled={isMe}
                    style={{ color: u.isDM ? "var(--blood)" : "var(--gold)" }}
                    title={u.isDM ? "Retirar el rol de Director de Juego" : "Asignar rol de Director de Juego (gestiona campañas, bestiario y sesiones)"}
                >
                    {u.isDM ? "✕ DM" : "🎲 DM"}
                </button>

                {FEATURES.map(f => {
                    if (isAdmin) {
                        return <span key={f.id} className="admin-perm-label" title={`Los administradores siempre pueden usar ${f.desc}`}>{f.name} ∞</span>;
                    }
                    const on = active.includes(f.id);
                    // Los permisos de IA solo se pueden activar dentro de su sección
                    const locked = f.parent && !active.includes(f.parent);
                    return (
                        <button
                            key={f.id}
                            className="btn btn-small"
                            onClick={() => onToggleFeature(u, f.id)}
                            disabled={isMe || locked}
                            style={{ color: on && !locked ? "var(--blood)" : "var(--gold)" }}
                            title={locked
                                ? `Activa antes «${featureById(f.parent).name}»`
                                : `${on ? "Quitar" : "Dar"} acceso a ${f.desc}`}
                        >
                            {on && !locked ? "✕" : "✓"} {f.name}
                        </button>
                    );
                })}

                <button
                    className="btn btn-small btn-danger"
                    onClick={() => onDelete(u)}
                    disabled={isMe}
                    title="Eliminar usuario y todos sus personajes de forma permanente"
                >
                    Eliminar
                </button>
            </div>
        </div>
    );
}
