import TokenTemplate from "../models/TokenTemplate.js";
import { sanitizeTemplate } from "../shared/tokenTemplate.js";

const fail = (status, message) => Object.assign(new Error(message), { status });

const withRefs = (q) => q
    .populate({ path: "monster",   select: "name" })
    .populate({ path: "object",    select: "name" })
    .populate({ path: "createdBy", select: "username" });

export const list = () => withRefs(TokenTemplate.find().sort({ name: 1 })).lean();

/**
 * Guarda un token en la biblioteca común. Si el mismo usuario ya guardó uno
 * con el mismo nombre y tipo, se actualiza en vez de duplicarlo.
 */
export const save = async (input, user) => {
    const { template, error } = sanitizeTemplate(input);
    if (error) throw fail(400, error);
    // Lo que ya no tenga (vínculo, PG) se borra de la versión guardada
    const unset = Object.fromEntries(["monster", "object", "hp"].filter(k => !template[k]).map(k => [k, 1]));
    const doc = await TokenTemplate.findOneAndUpdate(
        { createdBy: user._id, name: template.name, kind: template.kind },
        { $set: template, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return withRefs(TokenTemplate.findById(doc._id)).lean();
};

/** Solo quien lo creó o un administrador puede borrarlo. */
export const remove = async (id, user) => {
    const doc = await TokenTemplate.findById(id);
    if (!doc) throw fail(404, "Token no encontrado");
    if (user.role !== "admin" && doc.createdBy.toString() !== user._id.toString()) {
        throw fail(403, "Solo quien creó el token o un administrador puede borrarlo");
    }
    await doc.deleteOne();
    return { id };
};
