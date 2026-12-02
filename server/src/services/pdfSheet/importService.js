/**
 * Importación de una hoja rellenable: previsualización y aplicación.
 *
 * La confirmación vuelve a leer el PDF en el servidor en lugar de aceptar los
 * datos ya analizados que devolvería el cliente, así nunca se guarda nada que
 * no salga directamente del archivo.
 */
import mongoose from "mongoose";
import Character from "../../models/Character.js";
import BaseObject from "../../models/BaseObject.js";
import Spell from "../../models/Spell.js";
import * as characterService from "../characterService.js";
import { parseSheet, resolveDerived, normalizeName, SheetImportError } from "./importSheet.js";

const err = (message, status) => Object.assign(new Error(message), { status });

/* ───────── Catálogo ───────── */

const buildIndex = (docs) => {
    const index = new Map();
    for (const d of docs) {
        const key = normalizeName(d.name);
        if (!index.has(key)) index.set(key, d);
    }
    return index;
};

// Empareja por nombre (sin mayúsculas ni acentos) contra el catálogo
const resolveCatalog = async (parsed) => {
    const [objects, spells] = await Promise.all([
        BaseObject.find({}, "name").lean(),
        Spell.find({}, "name level").lean()
    ]);
    const objectIndex = buildIndex(objects);
    const spellIndex = buildIndex(spells);

    const inventory = parsed.inventory.map(line => {
        const found = objectIndex.get(normalizeName(line.name));
        return { ...line, baseObject: found?._id, matched: !!found };
    });
    const knownSpells = parsed.spells.map(line => {
        const found = spellIndex.get(normalizeName(line.name));
        return { ...line, spell: found?._id, catalogLevel: found?.level, matched: !!found };
    });
    return { inventory, spells: knownSpells };
};

const catalogWarnings = ({ inventory, spells }) => [
    ...inventory.filter(i => !i.matched).map(i => `Objeto «${i.name}» no está en el catálogo y no se importará`),
    ...spells.filter(s => !s.matched).map(s => `Conjuro «${s.name}» no está en el catálogo y no se importará`),
    ...spells.filter(s => s.matched && s.catalogLevel !== s.level)
        .map(s => `«${s.name}» está en el nivel ${s.level} de la hoja pero en el catálogo es de nivel ${s.catalogLevel}`)
];

/* ───────── Personaje destino ───────── */

const loadTarget = async (targetId, userId) => {
    if (!mongoose.isValidObjectId(targetId)) throw err("Personaje de destino no válido", 400);
    const target = await Character.findById(targetId);
    if (!target) throw err("Personaje no encontrado", 404);
    if (target.user.toString() !== userId.toString()) throw err("No tienes permiso para acceder a este personaje", 403);
    return target;
};

const sameItem = (a, b) =>
    a.baseObject.toString() === b.baseObject.toString() &&
    normalizeName(a.customName) === normalizeName(b.customName);

// Un objeto existente se conserva (con su durabilidad, notas y estado de equipado) si la hoja lo sigue listando
const planInventory = (target, resolved) => {
    const wanted = resolved.filter(i => i.matched);
    const existing = target ? target.inventory.toObject() : [];
    const kept = [], added = [];
    for (const item of wanted) {
        const match = existing.find(e => !kept.includes(e) && sameItem(e, item));
        if (match) kept.push(Object.assign(match, { quantity: item.quantity }));
        else added.push({ baseObject: item.baseObject, quantity: item.quantity, ...(item.customName && { customName: item.customName }) });
    }
    return { items: [...kept, ...added], removed: existing.filter(e => !kept.includes(e)) };
};

const planSpells = (target, resolved) => {
    const wanted = [...new Map(resolved.filter(s => s.matched).map(s => [s.spell.toString(), s])).values()];
    const existing = target ? (target.spellcasting?.spellsKnown?.toObject() ?? []) : [];
    const items = wanted.map(s => {
        const prev = existing.find(e => e.spell.toString() === s.spell.toString());
        return { spell: s.spell, prepared: s.prepared, notes: prev?.notes ?? "" };
    });
    return { items, removed: existing.filter(e => !items.some(i => i.spell.toString() === e.spell.toString())) };
};

/* ───────── Previsualización ───────── */

export const previewImport = async (buffer, userId, targetId = null) => {
    const parsed = await parseSheet(buffer);
    const target = targetId ? await loadTarget(targetId, userId) : null;
    const resolved = await resolveCatalog(parsed);
    const data = resolveDerived(parsed, target ? target.toObject() : {});

    const sameName = data.name
        ? await characterService.checkNameExists(data.name, userId, target?._id ?? null)
        : false;

    const preview = {
        data,
        inventory: resolved.inventory.map(({ name, quantity, customName, matched }) => ({ name, quantity, customName, matched })),
        spells: resolved.spells.map(({ name, level, prepared, matched }) => ({ name, level, prepared, matched })),
        warnings: [...parsed.warnings, ...catalogWarnings(resolved)],
        ignoredFields: parsed.ignored,
        nameExists: sameName,
        canCreate: !!data.name && !sameName
    };

    if (target) {
        const inv = planInventory(target, resolved.inventory);
        const sp = planSpells(target, resolved.spells);
        const bases = await BaseObject.find({ _id: { $in: inv.removed.map(i => i.baseObject) } }, "name").lean();
        const spells = await Spell.find({ _id: { $in: sp.removed.map(s => s.spell) } }, "name").lean();
        preview.target = { _id: target._id, name: target.name };
        preview.willRemove = {
            inventory: inv.removed.map(i => bases.find(b => b._id.equals(i.baseObject))?.name).filter(Boolean),
            spells: spells.map(s => s.name)
        };
    }
    return preview;
};

/* ───────── Aplicación ───────── */

// Convierte un objeto anidado en pares [ruta, valor] (las listas cuentan como valor)
const leaves = (obj, prefix = "") => Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" && !Array.isArray(v) ? leaves(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]);

export const applyImport = async (file, userId, { mode, targetId, keepPdf }) => {
    if (!["create", "overwrite"].includes(mode)) throw err("Indica si quieres crear un personaje nuevo o sobrescribir uno", 400);

    const parsed = await parseSheet(file.buffer);
    const resolved = await resolveCatalog(parsed);
    const warnings = [...parsed.warnings, ...catalogWarnings(resolved)];
    let characterId;

    if (mode === "create") {
        const data = resolveDerived(parsed, {});
        if (!data.name) throw err("La hoja no tiene nombre de personaje", 400);
        const inv = planInventory(null, resolved.inventory);
        const sp = planSpells(null, resolved.spells);
        if (!data.charClass) {
            data.charClass = "Fighter";
            warnings.push("La clase no se ha reconocido: se ha usado Guerrero");
        }
        data.spellcasting = { ...data.spellcasting, spellsKnown: sp.items };
        const created = await characterService.createCharacter({ ...data, inventory: inv.items }, userId);
        characterId = created._id;
    } else {
        const target = await loadTarget(targetId, userId);
        for (const [path, value] of leaves(resolveDerived(parsed, target.toObject()))) {
            if (path === "name" && value !== target.name &&
                await characterService.checkNameExists(value, userId, target._id)) {
                throw err(`Ya tienes otro personaje llamado "${value}"`, 409);
            }
            target.set(path, value);
        }
        target.inventory = planInventory(target, resolved.inventory).items;
        target.set("spellcasting.spellsKnown", planSpells(target, resolved.spells).items);
        await target.save();
        characterId = target._id;
    }

    if (keepPdf) {
        try {
            await characterService.attachCharacterSheet(characterId, { buffer: file.buffer, mimetype: "application/pdf", size: file.size }, userId);
        } catch {
            warnings.push("No se pudo guardar el PDF original en la ficha");
        }
    }

    return { character: await characterService.findCharacterById(characterId, userId), warnings };
};

export { SheetImportError };
