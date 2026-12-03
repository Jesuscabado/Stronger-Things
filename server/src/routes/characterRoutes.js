import { Router } from "express";
import { characterSheetUpload, avatarUpload, sheetImportUpload } from "../config/upload.js";
import {
    checkName,
    getAllCharacters,
    getCharacterById,
    createCharacter,
    updateCharacter,
    deleteCharacter,
    addItemToInventory,
    updateInventoryItem,
    removeInventoryItem,
    uploadCharacterSheet,
    downloadCharacterSheet,
    deleteCharacterSheet,
    downloadFillableSheet,
    previewSheetImport,
    confirmSheetImport,
    uploadAvatar,
    deleteAvatar,
    addSpellToCharacter,
    updateCharacterSpell,
    removeCharacterSpell,
    addDiaryEntryToCharacter,
    updateCharacterDiaryEntry,
    removeCharacterDiaryEntry,
    searchCharactersForDM
} from "../controllers/characterController.js";
import { validateBody, validateObjectId } from "../middlewares/validateBody.js";
import { authRequired } from "../middlewares/authRequired.js";
import { dmRequired } from "../middlewares/dmRequired.js";
import { rateLimit } from "../middlewares/rateLimit.js";

const router = Router();

router.use(authRequired);

// Búsqueda global de personajes (sólo DMs, para añadir a sesiones)
router.get("/search", dmRequired, searchCharactersForDM);

// Importar un personaje desde la hoja rellenable (previsualización y confirmación)
const importLimit = rateLimit({
    max: 20, windowMs: 10 * 60_000, keyFn: (req) => String(req.user._id),
    message: "Demasiadas importaciones. Espera unos minutos."
});
router.post("/import-pdf", importLimit, sheetImportUpload, previewSheetImport);
router.post("/import-pdf/confirm", importLimit, sheetImportUpload, confirmSheetImport);

// CRUD del personaje
router.get("/check-name", checkName);
router.get("/", getAllCharacters);
router.post("/", validateBody(["name", "charClass"]), createCharacter);
router.get("/:id", validateObjectId(), getCharacterById);
router.put("/:id", validateObjectId(), updateCharacter);
router.delete("/:id", validateObjectId(), deleteCharacter);

// Inventario
router.post("/:id/inventory", validateObjectId(), validateBody(["baseObject"]), addItemToInventory);
router.put("/:id/inventory/:itemId", validateObjectId(), validateObjectId("itemId"), updateInventoryItem);
router.delete("/:id/inventory/:itemId", validateObjectId(), validateObjectId("itemId"), removeInventoryItem);

// Hoja oficial rellenable generada desde el personaje (se calcula en cada petición)
router.get(
    "/:id/sheet.pdf",
    validateObjectId(),
    rateLimit({ max: 30, windowMs: 10 * 60_000, keyFn: (req) => String(req.user._id), message: "Demasiadas descargas. Espera unos minutos." }),
    downloadFillableSheet
);

// Hoja de personaje (PDF)
router.post("/:id/sheet", validateObjectId(), characterSheetUpload.single("sheet"), uploadCharacterSheet);
router.get("/:id/sheet", validateObjectId(), downloadCharacterSheet);
router.delete("/:id/sheet", validateObjectId(), deleteCharacterSheet);

// Avatar (imagen)
router.post("/:id/avatar", validateObjectId(), avatarUpload.single("avatar"), uploadAvatar);
router.delete("/:id/avatar", validateObjectId(), deleteAvatar);
router.post("/:id/spells", validateObjectId(),addSpellToCharacter);
router.patch("/:id/spells/:spellId", validateObjectId(),updateCharacterSpell);
router.delete("/:id/spells/:spellId", validateObjectId(),removeCharacterSpell);

// Diario del personaje
router.post("/:id/diary",validateObjectId(),validateBody(["content"]),addDiaryEntryToCharacter);
router.put(
"/:id/diary/:entryId",validateObjectId(),validateObjectId("entryId"),updateCharacterDiaryEntry);
router.delete("/:id/diary/:entryId",validateObjectId(),validateObjectId("entryId"),removeCharacterDiaryEntry);

export default router;
