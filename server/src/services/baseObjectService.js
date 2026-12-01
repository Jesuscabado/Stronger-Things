import BaseObject from "../models/BaseObject.js";
import { sanitizeCatalogData, canManageEntry } from "../utils/ownership.js";

export const findAllBaseObjects = () => BaseObject.find();
export const findBaseObjectById = (id) => BaseObject.findById(id);
export const checkNameExists = async (name, excludeId = null) => {
    const escaped = name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const query = { name: new RegExp(`^${escaped}$`, "i") };
    if (excludeId) query._id = { $ne: excludeId };
    return !!(await BaseObject.findOne(query).lean());
};

export const createBaseObject = async (data, user) => {
    const escaped = data.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const existing = await BaseObject.findOne({ name: new RegExp(`^${escaped}$`, "i") });
    if (existing) {
        const err = new Error(`Ya existe un objeto llamado "${data.name}"`);
        err.status = 409;
        throw err;
    }
    return BaseObject.create({ ...sanitizeCatalogData(data, user), createdBy: user._id });
};

export const updateBaseObject = async (id, data, user) => {
    const obj = await BaseObject.findById(id);
    if (!obj) throw Object.assign(new Error("Objeto no encontrado"), { status: 404 });
    if (!canManageEntry(obj, user)) throw Object.assign(new Error("Solo puedes modificar objetos que hayas creado"), { status: 403 });
    Object.assign(obj, sanitizeCatalogData(data, user));
    return obj.save();
};

export const deleteBaseObject = async (id, user) => {
    const obj = await BaseObject.findById(id);
    if (!obj) throw Object.assign(new Error("Objeto no encontrado"), { status: 404 });
    if (!canManageEntry(obj, user)) throw Object.assign(new Error("Solo puedes eliminar objetos que hayas creado"), { status: 403 });
    await obj.deleteOne();
    return { deleted: true, id };
};