/**
 * Permisos sobre los catálogos compartidos (objetos y hechizos).
 */

// Campos que solo un administrador puede fijar desde el cliente
export const sanitizeCatalogData = (data, user) => {
    const clean = { ...data };
    delete clean._id;
    delete clean.createdBy;
    if (user.role !== "admin") delete clean.isPublic;
    return clean;
};

// El admin gestiona todo; el resto, solo lo que ha creado y no sea del SRD.
// Las entradas antiguas sin createdBy quedan reservadas al admin.
export const canManageEntry = (entry, user) =>
    user.role === "admin" ||
    (!entry.isPublic && !!entry.createdBy && entry.createdBy.toString() === user._id.toString());
