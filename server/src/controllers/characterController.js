import * as characterService from "../services/characterService.js";
import { exportSheet } from "../services/pdfSheet/exportSheet.js";
import * as sheetImport from "../services/pdfSheet/importService.js";

const handleStatusError = (error, res, next) => {
    if (error.status) return res.status(error.status).json({ message: error.message });
    next(error);
};

export const checkName = async (req, res, next) => {
    try {
        const { name, excludeId } = req.query;
        if (!name || !name.trim()) return res.json({ exists: false });
        const exists = await characterService.checkNameExists(name, req.user._id, excludeId || null);
        res.json({ exists });
    } catch (err) { handleStatusError(err, res, next); }
};

export const getAllCharacters = async (req, res, next) => {
    try {
        const characters = await characterService.findAllCharacters(req.user._id);
        res.status(200).json(characters);
    } catch (error) { next(error); }
};

export const getCharacterById = async (req, res, next) => {
    try {
        const character = await characterService.findCharacterById(req.params.id, req.user._id);
        res.status(200).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const createCharacter = async (req, res, next) => {
    try {
        const character = await characterService.createCharacter(req.body, req.user._id);
        res.status(201).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const updateCharacter = async (req, res, next) => {
    try {
        const character = await characterService.updateCharacter(req.params.id, req.body, req.user._id);
        res.status(200).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const deleteCharacter = async (req, res, next) => {
    try {
        const result = await characterService.deleteCharacter(req.params.id, req.user._id);
        res.status(200).json(result);
    } catch (error) { handleStatusError(error, res, next); }
};

/* Inventario */

export const addItemToInventory = async (req, res, next) => {
    try {
        const { baseObject, ...instanceData } = req.body;
        if (!baseObject) return res.status(400).json({ message: "Falta el campo 'baseObject'" });
        const character = await characterService.giveObjectToCharacter(
            req.params.id, baseObject, instanceData, req.user._id
        );
        res.status(201).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const updateInventoryItem = async (req, res, next) => {
    try {
        const character = await characterService.updateInventoryItem(
            req.params.id, req.params.itemId, req.body, req.user._id
        );
        res.status(200).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const removeInventoryItem = async (req, res, next) => {
    try {
        const character = await characterService.removeInventoryItem(
            req.params.id, req.params.itemId, req.user._id
        );
        res.status(200).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

/* PDF */

export const uploadCharacterSheet = async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ message: "Falta el archivo PDF (campo 'sheet')" });
        const character = await characterService.attachCharacterSheet(req.params.id, req.file, req.user._id);
        res.status(200).json({ message: "Hoja subida", characterSheet: character.characterSheet });
    } catch (error) { handleStatusError(error, res, next); }
};

export const downloadCharacterSheet = async (req, res, next) => {
    try {
        const { url } = await characterService.getCharacterSheetUrl(req.params.id, req.user._id);
        res.redirect(url);
    } catch (e) { handleStatusError(e, res, next); }
};

// Hoja oficial rellenable (PDF con campos editables) generada desde el personaje
export const downloadFillableSheet = async (req, res, next) => {
    try {
        // findCharacterById comprueba que el personaje pertenece al usuario
        const character = await characterService.findCharacterById(req.params.id, req.user._id);
        const { pdf, warnings } = await exportSheet(character.toObject());

        const ascii = character.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[^\w.\- ]+/g, "").trim().replace(/\s+/g, "-") || "personaje";
        res.set({
            "Content-Type": "application/pdf",
            "Content-Length": String(pdf.length),
            "Content-Disposition":
                `attachment; filename="hoja-${ascii}.pdf"; filename*=UTF-8''${encodeURIComponent(`Hoja - ${character.name}.pdf`)}`,
            ...(warnings.length && { "X-Sheet-Warnings": encodeURIComponent(warnings.join("; ")) })
        });
        res.send(Buffer.from(pdf));
    } catch (error) { handleStatusError(error, res, next); }
};

// Importar una hoja rellenable: primero se previsualiza (no guarda nada)...
export const previewSheetImport = async (req, res, next) => {
    try {
        res.json(await sheetImport.previewImport(req.file.buffer, req.user._id, req.body.targetId || null));
    } catch (error) { handleStatusError(error, res, next); }
};

// ...y después se confirma: crea un personaje nuevo o sobrescribe uno del usuario
export const confirmSheetImport = async (req, res, next) => {
    try {
        const { mode, targetId, keepPdf } = req.body;
        const result = await sheetImport.applyImport(req.file, req.user._id, {
            mode, targetId, keepPdf: keepPdf === "true"
        });
        res.status(mode === "create" ? 201 : 200).json(result);
    } catch (error) { handleStatusError(error, res, next); }
};

export const deleteCharacterSheet = async (req, res, next) => {
    try {
        const result = await characterService.removeCharacterSheet(req.params.id, req.user._id);
        res.status(200).json(result);
    } catch (error) { handleStatusError(error, res, next); }
};

export const uploadAvatar = async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ message: "Falta la imagen (campo 'avatar')" });
        const character = await characterService.attachAvatar(req.params.id, req.file, req.user._id);
        res.status(200).json({ message: "Avatar subido", avatar: character.avatar });
    } catch (e) { handleStatusError(e, res, next); }
};

export const deleteAvatar = async (req, res, next) => {
    try {
        const result = await characterService.removeAvatar(req.params.id, req.user._id);
        res.status(200).json(result);
    } catch (e) { handleStatusError(e, res, next); }
};

/* ───────── Hechizos (NUEVO Fase 6b) ───────── */

export const addSpellToCharacter = async (req, res, next) => {
    try {
        const { spell, prepared, notes } = req.body;
        if (!spell) return res.status(400).json({ message: "Falta el campo 'spell' (id del hechizo)" });
        const character = await characterService.learnSpell(
            req.params.id, { spell, prepared, notes }, req.user._id
        );
        res.status(201).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const updateCharacterSpell = async (req, res, next) => {
    try {
        const character = await characterService.updateLearnedSpell(
            req.params.id, req.params.spellId, req.body, req.user._id
        );
        res.status(200).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const removeCharacterSpell = async (req, res, next) => {
    try {
        const character = await characterService.forgetSpell(
            req.params.id, req.params.spellId, req.user._id
        );
        res.status(200).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

/* ───────── Diario ───────── */

export const addDiaryEntryToCharacter = async (req, res, next) => {
    try {
        const character = await characterService.addDiaryEntry(
            req.params.id, req.body, req.user._id
        );
        res.status(201).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const updateCharacterDiaryEntry = async (req, res, next) => {
    try {
        const character = await characterService.updateDiaryEntry(
            req.params.id, req.params.entryId, req.body, req.user._id
        );
        res.status(200).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const removeCharacterDiaryEntry = async (req, res, next) => {
    try {
        const character = await characterService.removeDiaryEntry(
            req.params.id, req.params.entryId, req.user._id
        );
        res.status(200).json(character);
    } catch (error) { handleStatusError(error, res, next); }
};

export const searchCharactersForDM = async (req, res, next) => {
    try {
        const { q } = req.query;
        const results = await characterService.searchForDM(q || "");
        res.json(results);
    } catch (error) { handleStatusError(error, res, next); }
};