/**
 * Permisos que un administrador activa por usuario (User.features).
 * Los de IA gastan créditos de la API y cuelgan de una sección (`parent`):
 * solo valen si el usuario tiene también activada esa sección.
 */
export const FEATURES = [
    { id: "maps",          name: "Mapas",            desc: "el editor de mapas tácticos" },
    { id: "campaigns",     name: "Campañas",         desc: "la gestión de campañas y sesiones" },
    { id: "ai-maps",       name: "IA en mapas",      desc: "la generación de mapas con IA",              parent: "maps" },
    { id: "ai-encounters", name: "IA en encuentros", desc: "los encuentros afinados con IA",          parent: "campaigns" }
];

export const featureById = (id) => FEATURES.find(f => f.id === id);

/** ¿Puede usar el permiso? Los administradores los tienen todos. */
export const hasFeature = (user, id) => {
    const feature = featureById(id);
    if (!user || !feature) return false;
    if (user.role === "admin") return true;
    const active = user.features ?? [];
    return active.includes(id) && (!feature.parent || active.includes(feature.parent));
};
