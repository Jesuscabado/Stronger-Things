/**
 * Adaptador para la hoja rellenable OFICIAL de Wizards (5E_CharacterSheet_Fillable,
 * en inglés). Traduce sus campos a los nombres de nuestra plantilla para que
 * pasen por la misma validación que una hoja de StrongerThings.
 *
 * La correspondencia de casillas y líneas de conjuros se obtuvo de la posición
 * de cada campo en el PDF original.
 */
import { createRequire } from "node:module";
import { CLASS_LABELS, RACE_LABELS } from "../../shared/dndLabels.js";
import { ABILITIES } from "./sheetNames.js";

const ITEM_NAMES_EN = createRequire(import.meta.url)("./itemNamesEn.json");

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/\s+/g, " ").trim();

const ITEMS = new Map(Object.entries(ITEM_NAMES_EN).map(([en, es]) => [norm(en), es]));

const ABILITY_CODES = { strength: "STR", dexterity: "DEX", constitution: "CON", intelligence: "INT", wisdom: "WIS", charisma: "CHA" };
const SAVE_BOXES = { strength: 11, dexterity: 18, constitution: 19, intelligence: 20, wisdom: 21, charisma: 22 };
// Casillas 23-40, en el orden (alfabético en inglés) en que aparecen impresas
const SKILL_BOXES = ["acrobacias", "trato_animales", "arcano", "atletismo", "engano", "historia",
    "perspicacia", "intimidacion", "investigacion", "medicina", "naturaleza", "percepcion",
    "interpretacion", "persuasion", "religion", "juego_manos", "sigilo", "supervivencia"];
const DEATH_BOXES = { muerte_exito_: [12, 13, 14], muerte_fallo_: [15, 16, 17] };

// Por nivel: [campo del conjuro, casilla de "preparado"]
const SPELL_FIELDS = [
    /* 0 */ [["Spells 1014"],["Spells 1016"],["Spells 1017"],["Spells 1018"],["Spells 1019"],["Spells 1020"],["Spells 1021"],["Spells 1022"]],
    /* 1 */ [["Spells 1015","Check Box 251"],["Spells 1023","Check Box 309"],["Spells 1024","Check Box 3010"],["Spells 1025","Check Box 3011"],["Spells 1026","Check Box 3012"],["Spells 1027","Check Box 3013"],["Spells 1028","Check Box 3014"],["Spells 1029","Check Box 3015"],["Spells 1030","Check Box 3016"],["Spells 1031","Check Box 3017"],["Spells 1032","Check Box 3018"],["Spells 1033","Check Box 3019"]],
    /* 2 */ [["Spells 1046","Check Box 313"],["Spells 1034","Check Box 310"],["Spells 1035","Check Box 3020"],["Spells 1036","Check Box 3021"],["Spells 1037","Check Box 3022"],["Spells 1038","Check Box 3023"],["Spells 1039","Check Box 3024"],["Spells 1040","Check Box 3025"],["Spells 1041","Check Box 3026"],["Spells 1042","Check Box 3027"],["Spells 1043","Check Box 3028"],["Spells 1044","Check Box 3029"],["Spells 1045","Check Box 3030"]],
    /* 3 */ [["Spells 1048","Check Box 315"],["Spells 1047","Check Box 314"],["Spells 1049","Check Box 3031"],["Spells 1050","Check Box 3032"],["Spells 1051","Check Box 3033"],["Spells 1052","Check Box 3034"],["Spells 1053","Check Box 3035"],["Spells 1054","Check Box 3036"],["Spells 1055","Check Box 3037"],["Spells 1056","Check Box 3038"],["Spells 1057","Check Box 3039"],["Spells 1058","Check Box 3040"],["Spells 1059","Check Box 3041"]],
    /* 4 */ [["Spells 1061","Check Box 317"],["Spells 1060","Check Box 316"],["Spells 1062","Check Box 3042"],["Spells 1063","Check Box 3043"],["Spells 1064","Check Box 3044"],["Spells 1065","Check Box 3045"],["Spells 1066","Check Box 3046"],["Spells 1067","Check Box 3047"],["Spells 1068","Check Box 3048"],["Spells 1069","Check Box 3049"],["Spells 1070","Check Box 3050"],["Spells 1071","Check Box 3051"],["Spells 1072","Check Box 3052"]],
    /* 5 */ [["Spells 1074","Check Box 319"],["Spells 1073","Check Box 318"],["Spells 1075","Check Box 3053"],["Spells 1076","Check Box 3054"],["Spells 1077","Check Box 3055"],["Spells 1078","Check Box 3056"],["Spells 1079","Check Box 3057"],["Spells 1080","Check Box 3058"],["Spells 1081","Check Box 3059"]],
    /* 6 */ [["Spells 1083","Check Box 321"],["Spells 1082","Check Box 320"],["Spells 1084","Check Box 3060"],["Spells 1085","Check Box 3061"],["Spells 1086","Check Box 3062"],["Spells 1087","Check Box 3063"],["Spells 1088","Check Box 3064"],["Spells 1089","Check Box 3065"],["Spells 1090","Check Box 3066"]],
    /* 7 */ [["Spells 1092","Check Box 323"],["Spells 1091","Check Box 322"],["Spells 1093","Check Box 3067"],["Spells 1094","Check Box 3068"],["Spells 1095","Check Box 3069"],["Spells 1096","Check Box 3070"],["Spells 1097","Check Box 3071"],["Spells 1098","Check Box 3072"],["Spells 1099","Check Box 3073"]],
    /* 8 */ [["Spells 10101","Check Box 325"],["Spells 10100","Check Box 324"],["Spells 10102","Check Box 3074"],["Spells 10103","Check Box 3075"],["Spells 10104","Check Box 3076"],["Spells 10105","Check Box 3077"],["Spells 10106","Check Box 3078"]],
    /* 9 */ [["Spells 10108","Check Box 327"],["Spells 10107","Check Box 326"],["Spells 10109","Check Box 3079"],["Spells 101010","Check Box 3080"],["Spells 101011","Check Box 3081"],["Spells 101012","Check Box 3082"],["Spells 101013","Check Box 3083"]]

];

const ALIGNMENTS = {
    lg: "Lawful Good", ng: "Neutral Good", cg: "Chaotic Good",
    ln: "Lawful Neutral", n: "True Neutral", tn: "True Neutral", neutral: "True Neutral", cn: "Chaotic Neutral",
    le: "Lawful Evil", ne: "Neutral Evil", ce: "Chaotic Evil"
};

const SPELL_ABILITIES = {
    int: "intelligence", intelligence: "intelligence", inteligencia: "intelligence",
    wis: "wisdom", wisdom: "wisdom", sab: "wisdom", sabiduria: "wisdom",
    cha: "charisma", charisma: "charisma", car: "charisma", carisma: "charisma"
};

// Claves y etiquetas, de más larga a más corta ("half-elf" antes que "elf")
const candidates = (labels) => Object.entries(labels)
    .flatMap(([key, es]) => [[norm(key), key], [norm(es), key]])
    .sort((a, b) => b[0].length - a[0].length);
const CLASSES = candidates(CLASS_LABELS);
const RACES = candidates(RACE_LABELS);

const findIn = (list, text) => list.find(([name]) => norm(text).includes(name))?.[1];

const firstInt = (value) => {
    const s = String(value ?? "").replace(/[−–—]/g, "-").trim()
        .replace(/^(\d{1,3}(?:[.,]\d{3})+)\b/, m => m.replace(/[.,]/g, ""));   // 6,500 → 6500
    return s.match(/[+-]?\d+/)?.[0] ?? "";
};

const speedInFeet = (value) => {
    const metric = String(value ?? "").match(/(\d+(?:[.,]\d+)?)\s*(m|metros)\b/i);
    if (metric) return String(Math.round(Number(metric[1].replace(",", ".")) / 1.5) * 5);
    return firstInt(value);
};

/** "Paladin 3 / Warlock 2" → clase principal, nivel total y aviso */
const parseClassLevel = (value, warnings) => {
    const parts = String(value ?? "").split(/[/+,&]/).map(p => p.trim()).filter(Boolean);
    const found = parts.map(p => ({ key: findIn(CLASSES, p), level: Number(p.match(/\d+/)?.[0] ?? 0) }))
        .filter(p => p.key);
    if (!found.length) return { charClass: value ?? "", level: String(value ?? "").match(/\d+/)?.[0] ?? "" };
    const main = [...found].sort((a, b) => b.level - a.level)[0];
    const total = found.reduce((sum, p) => sum + p.level, 0);
    if (found.length > 1) {
        warnings.push(`Multiclase («${String(value).slice(0, 60)}»): se importa como ${CLASS_LABELS[main.key]} con nivel total ${total}`);
    }
    return { charClass: main.key, level: total ? String(total) : "" };
};

const parseItemLine = (raw) => {
    let name = raw.replace(/^[-•*·]\s*/, "").trim();
    let quantity = 1;
    let m;
    if ((m = name.match(/^(\d{1,4})\s*[x×*]\s*(.+)$/i))) [quantity, name] = [Number(m[1]), m[2]];
    else if ((m = name.match(/^(.+?)\s*(?:[x×]\s*(\d{1,4})|\((\d{1,4})\))$/i))) [name, quantity] = [m[1], Number(m[2] ?? m[3])];
    else if ((m = name.match(/^(\d{1,4})\s+(?!(?:ft|feet|pies|m|lb|gp|sp|cp|po|pp|pc)\b)(.+)$/i))) [quantity, name] = [Number(m[1]), m[2]];
    name = name.trim().replace(/[.;:]+$/, "");
    return name ? { name, quantity: Math.max(quantity, 1) } : null;
};

/**
 * Nombres con los que buscar en el catálogo un objeto escrito en inglés: tal
 * cual, en singular y traducidos (el catálogo puede estar en cualquier idioma).
 */
export const itemAliases = (name) => {
    const forms = [name, name.replace(/s$/i, "")];
    return [...forms, ...forms.map(f => ITEMS.get(norm(f))).filter(Boolean)];
};

const parseEquipment = (equipment, weapons) => {
    const items = String(equipment ?? "").split(/[\n\r;]+/)
        .flatMap(line => line.split(/,(?![^(]*\))/))
        .map(s => parseItemLine(s.trim())).filter(Boolean);
    for (const w of weapons) {
        const item = parseItemLine(w);
        if (item && !items.some(i => norm(i.name) === norm(item.name))) items.push(item);
    }
    return items.map(i => `${i.quantity} x ${i.name.replace(/[[\]]/g, "")}`).join("\n");
};

const parseProficiencies = (value) => {
    const languages = [], other = [];
    for (const line of String(value ?? "").split(/[\n\r]+/).map(l => l.trim()).filter(Boolean)) {
        const m = line.match(/^(?:languages|idiomas)\s*[:\-]?\s*(.+)$/i);
        if (m) languages.push(...m[1].split(/[,;]/).map(s => s.trim()).filter(Boolean));
        else other.push(line);
    }
    return { languages: languages.join("\n"), other: other.join("\n") };
};

// Los nombres oficiales llevan espacios sobrantes ("Race ", "DEXmod "): se comparan limpios
const lookup = (map) => {
    const clean = new Map([...map].map(([k, v]) => [norm(k), v]));
    return (name) => clean.get(norm(name));
};

export const isOfficialSheet = ({ text, checks }) => {
    const t = lookup(text), c = lookup(checks);
    return ["CharacterName", "ClassLevel", "STR", "ProficienciesLang"].every(n => t(n) !== undefined)
        && c("Check Box 11") !== undefined;
};

export const fromOfficialSheet = ({ text: rawText, checks: rawChecks }) => {
    const get = lookup(rawText), isOn = lookup(rawChecks);
    const val = (name) => String(get(name) ?? "").trim();
    const warnings = ["Hoja oficial en inglés detectada: revisa la vista previa antes de confirmar"];
    const text = new Map(), checks = new Map();
    // Una casilla vacía no se escribe: al sobrescribir un personaje no borra lo que ya tenía
    const set = (field, value) => { const v = String(value ?? "").trim(); if (v) text.set(field, v); };

    const { charClass, level } = parseClassLevel(val("ClassLevel"), warnings);
    set("nombre", val("CharacterName") || val("CharacterName 2"));
    if (!text.has("nombre")) warnings.push("La hoja no tiene nombre de personaje");
    set("clase", charClass);
    set("nivel", level);
    set("trasfondo", val("Background"));
    const race = val("Race");
    const raceKey = findIn(RACES, race);
    if (raceKey && !RACES.some(([n]) => n === norm(race))) {
        warnings.push(`Raza «${race.slice(0, 40)}» importada como ${RACE_LABELS[raceKey]}`);
    }
    set("raza", raceKey ?? race);
    const alignment = val("Alignment");
    set("alineamiento", ALIGNMENTS[norm(alignment).replace(/[.\s]/g, "")] ?? alignment);
    set("experiencia", firstInt(val("XP")));

    for (const [key, es] of ABILITIES) {
        const code = ABILITY_CODES[key];
        let score = val(code);
        const mod = val(code === "CHA" ? "CHamod" : `${code}mod`);
        // Muchos escriben el modificador en la casilla grande y la puntuación en la pequeña
        if (/^[+-]/.test(score) && /^\d+$/.test(mod) && Number(mod) >= 3) score = mod;
        set(`${es}_puntuacion`, firstInt(score));
        checks.set(`salvacion_${es}_competente`, !!isOn(`Check Box ${SAVE_BOXES[key]}`));
    }
    SKILL_BOXES.forEach((es, i) => checks.set(`habilidad_${es}_competente`, !!isOn(`Check Box ${23 + i}`)));
    for (const [field, boxes] of Object.entries(DEATH_BOXES)) {
        boxes.forEach((n, i) => checks.set(`${field}${i + 1}`, !!isOn(`Check Box ${n}`)));
    }

    const inspiration = norm(val("Inspiration"));
    checks.set("inspiracion", !!inspiration && !["0", "no"].includes(inspiration));
    set("bono_competencia", firstInt(val("ProfBonus")));
    set("percepcion_pasiva", firstInt(val("Passive")));
    set("clase_armadura", firstInt(val("AC")));
    set("iniciativa", firstInt(val("Initiative")));
    set("velocidad", speedInFeet(val("Speed")));
    set("pg_maximos", firstInt(val("HPMax")));
    set("pg_actuales", firstInt(val("HPCurrent")));
    set("pg_temporales", firstInt(val("HPTemp")));

    const dice = `${val("HD")} ${val("HDTotal")}`.match(/d\s*(4|6|8|10|12|20)\b/i)?.[1];
    set("dados_golpe_tipo", dice ? `d${dice}` : "");
    set("dados_golpe_total", val("HDTotal").match(/^\s*(\d+)/)?.[1] ?? level);

    set("rasgos_personalidad", val("PersonalityTraits"));
    set("ideales", val("Ideals"));
    set("vinculos", val("Bonds"));
    set("defectos", val("Flaws"));
    const prof = parseProficiencies(val("ProficienciesLang"));
    set("idiomas", prof.languages);
    set("otras_competencias", prof.other);
    set("historia", val("Backstory"));
    set("aliados", [val("FactionName"), val("Allies")].filter(Boolean).join("\n"));
    set("tesoro", val("Treasure"));
    const attacks = val("AttacksSpellcasting");
    set("rasgos_adicionales", [val("Features and Traits"), val("Feat+Traits"),
        attacks && `Ataques y conjuros:\n${attacks}`].filter(Boolean).join("\n\n"));

    for (const [es, field] of [["edad", "Age"], ["altura", "Height"], ["peso", "Weight"],
        ["ojos", "Eyes"], ["piel", "Skin"], ["pelo", "Hair"]]) set(es, val(field));

    // El modelo solo guarda cobre, plata y oro: electro y platino se convierten
    const coin = (name) => Number(firstInt(val(name)) || 0);
    const [ep, pp] = [coin("EP"), coin("PP")];
    if (ep || pp) warnings.push(`Monedas convertidas: ${ep} de electro a ${ep * 5} de plata y ${pp} de platino a ${pp * 10} de oro`);
    const silver = coin("SP") + ep * 5, gold = coin("GP") + pp * 10;
    set("monedas_cobre", firstInt(val("CP")));
    set("monedas_plata", silver || val("SP") ? silver : "");
    set("monedas_oro", gold || val("GP") ? gold : "");

    set("equipo", parseEquipment(val("Equipment"), ["Wpn Name", "Wpn Name 2", "Wpn Name 3"].map(val)));

    set("conjuros_aptitud", SPELL_ABILITIES[norm(val("SpellcastingAbility 2"))] ?? val("SpellcastingAbility 2"));
    set("conjuros_cd", firstInt(val("SpellSaveDC 2")));
    set("conjuros_ataque", firstInt(val("SpellAtkBonus 2")));
    for (let lvl = 1; lvl <= 9; lvl++) {
        set(`espacios_${lvl}_total`, firstInt(val(`SlotsTotal ${18 + lvl}`)));
        set(`espacios_${lvl}_gastados`, firstInt(val(`SlotsRemaining ${18 + lvl}`)));   // en la hoja: "gastados"
    }

    const spells = SPELL_FIELDS.flatMap((lines, lvl) => lines
        .map(([field, box]) => ({ name: val(field).slice(0, 100), level: lvl, prepared: box ? !!isOn(box) : false }))
        .filter(s => s.name));

    return { text, checks, spells, warnings };
};
