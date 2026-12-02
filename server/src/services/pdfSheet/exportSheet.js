/**
 * Rellena la hoja rellenable con los datos de un personaje.
 *
 * El PDF resultante NO se aplana: conserva los campos para poder editarlo en
 * cualquier lector y volver a importarlo.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts } from "pdf-lib";
import {
    abilityMod, formatMod, proficiencyBonus, passivePerception,
    savingThrowMod, skillMod, SKILL_LIST, ABILITY_LIST,
    equippedWeapons, weaponAttackBonus
} from "../../shared/dndCalc.js";
import {
    translateClass, translateRace, translateAlignment, translateBackground
} from "../../shared/dndLabels.js";
import { FIELD_MAP, INVENTORY_MAP, SPELL_MAP } from "./fieldMap.js";
import { ATTACK_ROWS, SPELL_LINES } from "./sheetNames.js";

export const TEMPLATE_PATH = fileURLToPath(new URL("../../../assets/sheets/dnd5e-sheet.pdf", import.meta.url));

let templateCache = null;
const loadTemplate = async () => {
    if (templateCache) return templateCache;
    try {
        templateCache = await readFile(TEMPLATE_PATH);
    } catch {
        const err = new Error("La hoja rellenable no está instalada en el servidor");
        err.status = 503;
        throw err;
    }
    return templateCache;
};

/* ───────── Valores ───────── */

const getPath = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj);

const ENUM_LABELS = {
    class: translateClass,
    race: translateRace,
    alignment: translateAlignment,
    background: translateBackground,
    ability: (key) => ABILITY_LIST.find(a => a.key === key)?.label || ""
};

const skillByKey = (key) => SKILL_LIST.find(s => s.key === key);

// Valores calculados, igual que se muestran en la aplicación
const derivedValue = (character, name) => {
    const [kind, arg, extra] = name.split(".");
    switch (kind) {
        case "abilityMod": return abilityMod(character.abilityScores?.[arg]);
        case "savingThrow": return savingThrowMod(character, arg);
        case "skill": return skillMod(character, skillByKey(arg));
        case "proficiencyBonus": return proficiencyBonus(character);
        case "passivePerception": return passivePerception(character);
        case "spellcastingClass":
            return character.spellcasting?.ability ? translateClass(character.charClass) : "";
        case "attack": {
            const weapon = equippedWeapons(character)[Number(arg)];
            if (!weapon) return "";
            const stats = weapon.baseObject.stats;
            if (extra === "name") return weapon.customName || weapon.baseObject.name;
            if (extra === "bonus") return weaponAttackBonus(character, weapon);
            return [stats.damage, stats.damageType].filter(Boolean).join(" ");
        }
        default: return "";
    }
};

const isSet = (v) => v !== null && v !== undefined && v !== "";

const entryValue = (character, e) => {
    if (e.path.startsWith("derived:")) return derivedValue(character, e.path.slice(8));
    if (e.path.startsWith("user.")) return getPath(character, e.path);
    let value = getPath(character, e.path);
    if (e.transform === "initiative") {
        return (value ?? 0) + abilityMod(character.abilityScores?.dexterity);
    }
    // Campos que solo guardan un valor si se ha sobrescrito a mano
    if (e.direction === "check" && !isSet(value)) value = derivedValue(character, e.derived);
    if (e.labels) value = ENUM_LABELS[e.labels](value);
    return value;
};

const formatValue = (e, value) => {
    switch (e.type) {
        case "signed": return isSet(value) && value !== "" && Number.isFinite(Number(value)) ? formatMod(Number(value)) : "";
        case "int": return Number.isFinite(Number(value)) && isSet(value) ? String(Math.trunc(Number(value))) : "";
        case "list": return Array.isArray(value) ? value.join("\n") : "";
        default: return isSet(value) ? String(value) : "";
    }
};

/* ───────── Inventario y conjuros ───────── */

// "2 x Espada larga" o, con nombre propio, "1 x Espada larga [Andúril]"
export const formatInventoryLine = (item) => {
    const base = item.baseObject?.name;
    if (!base) return null;
    const custom = item.customName ? ` [${item.customName}]` : "";
    return `${item.quantity ?? 1} x ${base}${custom}`;
};

const spellsByLevel = (character) => {
    const levels = Array.from({ length: SPELL_LINES.length }, () => []);
    for (const known of character.spellcasting?.spellsKnown || []) {
        if (!known.spell?.name) continue;
        const level = Math.min(Math.max(Number(known.spell.level) || 0, 0), SPELL_LINES.length - 1);
        levels[level].push(known);
    }
    return levels;
};

/* ───────── Texto compatible con la fuente del PDF ───────── */

const makeSanitizer = (font) => {
    const supported = new Set(font.getCharacterSet());
    return (text) =>
        [...String(text).normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, " ")]
            .map(ch => {
                if (ch === "\n" || supported.has(ch.codePointAt(0))) return ch;
                return /\p{L}/u.test(ch) ? "?" : ""; // letras raras → "?", emojis y símbolos se omiten
            })
            .join("");
};

/* ───────── Exportación ───────── */

/**
 * @param {object} character  Personaje con inventory.baseObject, user y
 *                            spellcasting.spellsKnown.spell cargados.
 * @returns {{ pdf: Uint8Array, warnings: string[] }}
 */
export const exportSheet = async (character) => {
    const doc = await PDFDocument.load(await loadTemplate());
    const form = doc.getForm();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const clean = makeSanitizer(font);
    const warnings = [];

    const setText = (name, value) => form.getTextField(name).setText(clean(value));
    const setCheck = (name, on) => (on ? form.getCheckBox(name).check() : form.getCheckBox(name).uncheck());

    for (const e of FIELD_MAP) {
        const value = entryValue(character, e);
        if (e.type === "bool") {
            setCheck(e.field, !!value);
        } else if (e.type === "dots") {
            const filled = Math.min(Math.max(Number(value) || 0, 0), e.count);
            for (let i = 1; i <= e.count; i++) setCheck(`${e.field}${i}`, i <= filled);
        } else {
            setText(e.field, formatValue(e, value));
        }
    }

    // Inventario: un objeto por línea
    const lines = (character.inventory || []).map(formatInventoryLine).filter(Boolean);
    setText(INVENTORY_MAP.field, lines.join("\n"));

    // Más armas equipadas que filas de ataque
    const extraWeapons = equippedWeapons(character).length - ATTACK_ROWS;
    if (extraWeapons > 0) warnings.push(`${extraWeapons} arma(s) equipada(s) no caben en la tabla de ataques`);

    // Conjuros por nivel
    const byLevel = spellsByLevel(character);
    for (const group of SPELL_MAP) {
        const known = byLevel[group.level];
        group.lines.forEach((line, i) => {
            const spell = known[i];
            setText(line.name, spell ? spell.spell.name : "");
            if (line.prepared) setCheck(line.prepared, !!spell?.prepared);
        });
        if (known.length > group.lines.length) {
            const label = group.level === 0 ? "trucos" : `conjuros de nivel ${group.level}`;
            warnings.push(`${known.length - group.lines.length} ${label} no caben en la hoja`);
        }
    }

    // Marcar como "dirty" no basta para algunos lectores: dejamos las apariencias listas
    form.updateFieldAppearances(font);
    doc.setTitle(clean(`${character.name} - Hoja de personaje`));
    doc.setProducer("StrongerThings");
    return { pdf: await doc.save({ updateFieldAppearances: false }), warnings };
};

