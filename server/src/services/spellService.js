import Spell from "../models/Spell.js";
import { sanitizeCatalogData, canManageEntry } from "../utils/ownership.js";

/**
 * Devuelve el catálogo de hechizos.
 * Soporta filtros opcionales: ?class=Wizard, ?level=3, ?search=fuego
 */
export const listSpells = async ({ charClass, level, search } = {}) => {
    const query = {};
    if (charClass) query.classes = charClass;
    if (level !== undefined && level !== "" && level !== null) {
        query.level = Number(level);
    }
    if (search) {
        const escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        query.name = { $regex: escaped, $options: "i" };
    }
    return Spell.find(query).sort({ level: 1, name: 1 });
};

export const getSpellById = (id) => Spell.findById(id);

export const checkNameExists = async (name, excludeId = null) => {
    const escaped = name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const query = { name: new RegExp(`^${escaped}$`, "i") };
    if (excludeId) query._id = { $ne: excludeId };
    return !!(await Spell.findOne(query).lean());
};

export const createSpell = async (data, user) => {
    const escaped = data.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const existing = await Spell.findOne({ name: new RegExp(`^${escaped}$`, "i") });
    if (existing) {
        const err = new Error(`Ya existe un hechizo llamado "${data.name}"`);
        err.status = 409;
        throw err;
    }
    return Spell.create({ ...sanitizeCatalogData(data, user), createdBy: user._id });
};

export const upsertSpellByName = async (data) => {
    return Spell.findOneAndUpdate(
        { name: data.name },
        data,
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
};

export const deleteSpell = async (id, user) => {
    const spell = await Spell.findById(id);
    if (!spell) throw Object.assign(new Error("Hechizo no encontrado"), { status: 404 });
    if (!canManageEntry(spell, user)) throw Object.assign(new Error("Solo puedes eliminar hechizos que hayas creado"), { status: 403 });
    await spell.deleteOne();
    return { deleted: true };
};

export const countSpells = () => Spell.countDocuments();
