/**
 * Lee una hoja rellenable (exportada por StrongerThings y editada después) y
 * la convierte en datos de personaje. No accede a la base de datos.
 *
 * Nunca se confía en el PDF: cada valor se valida, se recorta y se limita al
 * rango del esquema. Lo que no se reconoce se descarta y se informa en `warnings`.
 */
import { PDFDocument, PDFTextField, PDFCheckBox } from "pdf-lib";
import {
    CLASS_LABELS, RACE_LABELS, ALIGNMENT_LABELS, BACKGROUND_LABELS
} from "../../shared/dndLabels.js";
import { ABILITY_LIST, abilityMod, proficiencyBonus, passivePerception } from "../../shared/dndCalc.js";
import { FIELD_MAP, INVENTORY_MAP, SPELL_MAP, mappedFieldNames } from "./fieldMap.js";
import { isOfficialSheet, fromOfficialSheet } from "./officialSheet.js";

export class SheetImportError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.name = "SheetImportError";
        this.status = status;
    }
}

const MAX_FIELDS = 2000;          // una hoja normal tiene unos 340
const MAX_LIST_ITEMS = 50;
const MAX_INVENTORY_LINES = 200;
const MIN_RECOGNIZED = 0.8;       // fracción de campos conocidos para aceptar el PDF

/* ───────── Utilidades ───────── */

export const normalizeName = (text) =>
    String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/\s+/g, " ").trim();

const cleanText = (value, max) =>
    String(value ?? "")
        .normalize("NFC")
        .replace(/\r\n?/g, "\n")
        .replace(/[^\S\n]+/g, " ")              // tabuladores y espacios raros → espacio
        .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "")
        .replace(/ *\n */g, "\n")
        .trim()
        .slice(0, max);

const setPath = (obj, path, value) => {
    const keys = path.split(".");
    let cur = obj;
    keys.slice(0, -1).forEach(k => { cur = cur[k] ??= {}; });
    cur[keys.at(-1)] = value;
};

// Etiqueta en español (o clave en inglés) → clave del enum
const reverseLabels = (labels) => {
    const map = new Map();
    for (const [key, label] of Object.entries(labels)) {
        map.set(normalizeName(label), key);
        map.set(normalizeName(key), key);
    }
    return map;
};
const ENUMS = {
    class: reverseLabels(CLASS_LABELS),
    race: reverseLabels(RACE_LABELS),
    alignment: reverseLabels(ALIGNMENT_LABELS),
    background: reverseLabels(BACKGROUND_LABELS),
    // Solo estas tres aptitudes admite el modelo
    ability: new Map(ABILITY_LIST
        .filter(a => ["intelligence", "wisdom", "charisma"].includes(a.key))
        .flatMap(a => [[normalizeName(a.label), a.key], [normalizeName(a.key), a.key]]))
};

// "+3", "-1", "−1" (menos tipográfico), "3", "3.0"
export const parseNumber = (text) => {
    // Solo se ignoran los espacios de los extremos: "3 4" no es 34
    const s = String(text).replace(/[−–—]/g, "-").trim();
    return /^[+-]?\d+(\.\d+)?$/.test(s) ? Math.trunc(Number(s)) : null;
};

/* ───────── Lectura del formulario ───────── */

const readForm = async (buffer) => {
    if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
        throw new SheetImportError("El archivo no es un PDF válido");
    }
    // pdf-lib puede fallar al cargar o, con archivos dañados, al leer el formulario
    let fields;
    try {
        const doc = await PDFDocument.load(buffer, { updateMetadata: false });
        fields = doc.getForm().getFields();
    } catch {
        throw new SheetImportError("No se pudo leer el PDF (¿está dañado o protegido con contraseña?)");
    }
    if (fields.length > MAX_FIELDS) throw new SheetImportError("El PDF tiene demasiados campos");

    const text = new Map();
    const checks = new Map();
    for (const f of fields) {
        try {
            if (f instanceof PDFTextField) text.set(f.getName(), f.getText() ?? "");
            else if (f instanceof PDFCheckBox) checks.set(f.getName(), f.isChecked());
        } catch { /* campo con formato extraño: se ignora */ }
    }
    return { text, checks };
};

/* ───────── Análisis ───────── */

/**
 * @param {Buffer} buffer  Contenido del PDF
 * @returns {Promise<{data: object, pending: object[], inventory: object[], spells: object[], warnings: string[], ignored: string[]}>}
 */
export const parseSheet = async (buffer) => {
    const form = await readForm(buffer);
    const official = isOfficialSheet(form) ? fromOfficialSheet(form) : null;
    const { text, checks } = official ?? form;
    const known = new Set(mappedFieldNames());
    const present = [...text.keys(), ...checks.keys()];
    const recognized = present.filter(n => known.has(n)).length;
    if (!official && recognized < known.size * MIN_RECOGNIZED) {
        throw new SheetImportError(
            "Este PDF no es una hoja de StrongerThings ni la hoja rellenable oficial de D&D 5e. No se pueden leer hojas escaneadas, fotos ni PDF sin campos rellenables.",
            422
        );
    }

    const warnings = [...(official?.warnings ?? [])];
    const data = {};
    const pending = [];
    const warn = (msg) => warnings.push(msg);

    const readInt = (e, raw) => {
        const n = parseNumber(raw);
        if (n === null) { warn(`«${e.field}»: «${cleanText(raw, 30)}» no es un número y se ha ignorado`); return null; }
        const min = e.min ?? 0, max = e.max ?? 999_999_999;
        const clamped = Math.min(Math.max(n, min), max);
        if (clamped !== n) warn(`«${e.field}»: ${n} está fuera de rango (${min} a ${max}) y se ha ajustado a ${clamped}`);
        return clamped;
    };

    for (const e of FIELD_MAP) {
        if (e.direction === "export") continue;

        if (e.type === "bool") {
            setPath(data, e.path, !!checks.get(e.field));
            continue;
        }
        if (e.type === "dots") {
            let n = 0;
            for (let i = 1; i <= e.count; i++) if (checks.get(`${e.field}${i}`)) n++;
            setPath(data, e.path, n);
            continue;
        }

        const raw = text.get(e.field);
        if (raw === undefined) continue;
        const value = cleanText(raw, e.type === "list" ? 5000 : (e.path.startsWith("personality.") ? 5000 : 100));

        if (e.type === "list") {
            const items = [...new Set(value.split(/[\n;]+/).map(s => s.trim().slice(0, 100)).filter(Boolean))];
            if (items.length > MAX_LIST_ITEMS) warn(`«${e.field}»: solo se importan los primeros ${MAX_LIST_ITEMS} elementos`);
            setPath(data, e.path, items.slice(0, MAX_LIST_ITEMS));
            continue;
        }

        if (e.type === "enum") {
            if (!value) {
                if (e.path === "name" || e.labels === "class") warn(`«${e.field}» está vacío`);
                continue;
            }
            const key = ENUMS[e.labels]?.get(normalizeName(value));
            if (key) setPath(data, e.path, key);
            else if (e.labels === "background") setPath(data, e.path, value.slice(0, 60)); // el trasfondo admite texto libre
            else warn(`«${e.field}»: «${value.slice(0, 40)}» no es un valor conocido y se ha ignorado`);
            continue;
        }

        if (e.type === "text") {
            if (e.path === "name") {
                if (value) setPath(data, e.path, value);
                else warn("La hoja no tiene nombre de personaje");
            } else if (e.path === "combatStats.hitDice.type") {
                const dice = value.toLowerCase().replace(/\s+/g, "");
                if (/^d(4|6|8|10|12|20)$/.test(dice)) setPath(data, e.path, dice);
                else if (value) warn(`«${e.field}»: «${value.slice(0, 20)}» no es un tipo de dado válido (d6, d8, d10, d12) y se ha ignorado`);
            } else {
                setPath(data, e.path, e.path.startsWith("physical.") ? value.slice(0, 60) : value);
            }
            continue;
        }

        // Numéricos: un campo vacío significa "sin cambios"
        if (!value) continue;
        const n = readInt(e, value);
        if (n === null) continue;

        if (e.transform === "initiative" || e.direction === "check") {
            // Se resuelven al final, cuando se conocen las características
            pending.push({ path: e.path, transform: e.transform, derived: e.derived, value: n });
        } else {
            setPath(data, e.path, n);
        }
    }

    // Inventario: "2 x Espada larga [Andúril]"
    const inventory = [];
    const lines = cleanText(text.get(INVENTORY_MAP.field), 20_000).split("\n").filter(Boolean);
    if (lines.length > MAX_INVENTORY_LINES) warn(`Solo se importan las primeras ${MAX_INVENTORY_LINES} líneas del equipo`);
    for (const line of lines.slice(0, MAX_INVENTORY_LINES)) {
        const m = line.match(/^(?:(\d{1,4})\s*[x×*]\s*)?(.+?)(?:\s*\[([^\]]+)\])?$/i);
        const name = m?.[2]?.trim();
        if (!name) continue;
        inventory.push({
            name: name.slice(0, 100),
            quantity: Math.max(m[1] ? Number(m[1]) : 1, 1),
            ...(m[3] && { customName: m[3].trim().slice(0, 100) })
        });
    }

    // Conjuros por nivel
    const spells = official ? official.spells : [];
    for (const group of official ? [] : SPELL_MAP) {
        for (const line of group.lines) {
            const name = cleanText(text.get(line.name), 100);
            if (!name) continue;
            spells.push({
                name,
                level: group.level,
                prepared: line.prepared ? !!checks.get(line.prepared) : false
            });
        }
    }

    // Campos desconocidos con contenido (p. ej. añadidos por otro programa)
    const ignored = official ? [] : [...text.entries()]
        .filter(([name, value]) => !known.has(name) && String(value).trim())
        .map(([name]) => name.slice(0, 60)).slice(0, 20);

    return { data, pending, inventory, spells, warnings, ignored, source: official ? "official" : "own" };
};

/**
 * Resuelve los valores que dependen de otros: la iniciativa (la hoja guarda el
 * total) y los valores que solo se guardan si difieren del cálculo automático.
 *
 * @param {object} parsed  Resultado de parseSheet
 * @param {object} base    Personaje existente (o {} al crear uno nuevo)
 * @returns {object}       Copia de `data` con esos valores resueltos
 */
export const resolveDerived = (parsed, base = {}) => {
    const data = structuredClone(parsed.data);
    const merged = structuredClone(base);
    const apply = (src) => {
        const walk = (obj, prefix = "") => Object.entries(obj).forEach(([k, v]) => {
            const path = prefix + k;
            if (v && typeof v === "object" && !Array.isArray(v)) walk(v, path + ".");
            else setPath(merged, path, v);
        });
        walk(src);
    };
    apply(data);

    for (const p of parsed.pending) {
        if (p.transform === "initiative") {
            setPath(data, p.path, p.value - abilityMod(merged.abilityScores?.dexterity));
            continue;
        }
        // Valor manual solo si se aparta del cálculo automático
        const probe = structuredClone(merged);
        setPath(probe, p.path, null);
        const automatic = p.derived === "proficiencyBonus" ? proficiencyBonus(probe) : passivePerception(probe);
        setPath(data, p.path, p.value === automatic ? null : p.value);
    }
    return data;
};

