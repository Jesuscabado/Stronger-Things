/**
 * Correspondencia entre los campos de la hoja rellenable y el modelo Character.
 *
 * Cada entrada tiene:
 *   field     nombre del campo en el PDF
 *   path      ruta en el modelo (o dato del que se obtiene)
 *   type      "text" | "int" | "signed" | "bool" | "enum" | "list" | "dots"
 *   transform "initiative": la hoja guarda el total y el modelo solo el extra
 *   direction "both"   se exporta y se importa
 *             "export" solo se exporta (valor calculado o sin vuelta atrás)
 *             "check"  se exporta y al importar solo sirve para detectar un
 *                      valor manual (override)
 *
 * Los inventarios y conjuros referencian documentos del catálogo: van aparte
 * (INVENTORY_MAP y SPELL_MAP) porque al importar hay que buscarlos por nombre.
 */
import { ABILITIES, SKILLS, SPELL_LINES, ATTACK_ROWS, DEATH_SAVES } from "./sheetNames.js";

const entry = (field, path, type = "text", direction = "both", extra = {}) =>
    ({ field, path, type, direction, ...extra });
const MAX_COINS = 999_999_999;
const int = (field, path, min, max) => entry(field, path, "int", "both", { min, max });

const identity = [
    entry("nombre", "name"),
    entry("clase", "charClass", "enum", "both", { labels: "class" }),
    int("nivel", "level", 1, 20),
    entry("trasfondo", "background", "enum", "both", { labels: "background" }),
    entry("jugador", "user.username", "text", "export"),
    entry("raza", "race", "enum", "both", { labels: "race" }),
    entry("alineamiento", "alignment", "enum", "both", { labels: "alignment" }),
    int("experiencia", "experiencePoints", 0, 10_000_000)
];

const abilities = ABILITIES.flatMap(([key, es]) => [
    int(`${es}_puntuacion`, `abilityScores.${key}`, 1, 30),
    entry(`${es}_modificador`, `derived:abilityMod.${key}`, "signed", "export"),
    entry(`salvacion_${es}_competente`, `proficiencies.savingThrows.${key}`, "bool"),
    entry(`salvacion_${es}`, `derived:savingThrow.${key}`, "signed", "export")
]);

const skills = SKILLS.flatMap(([key, es]) => [
    entry(`habilidad_${es}_competente`, `proficiencies.skills.${key}`, "bool"),
    entry(`habilidad_${es}`, `derived:skill.${key}`, "signed", "export")
]);

const combat = [
    entry("inspiracion", "inspiration", "bool"),
    entry("bono_competencia", "combatStats.proficiencyBonusOverride", "signed", "check", { derived: "proficiencyBonus", min: -99, max: 99 }),
    entry("percepcion_pasiva", "combatStats.passivePerceptionOverride", "int", "check", { derived: "passivePerception", min: 0, max: 99 }),
    int("clase_armadura", "combatStats.armorClass", 0, 99),
    // En la hoja va el total (bonificador extra + mod. de Destreza); el modelo guarda solo el extra
    entry("iniciativa", "combatStats.initiative", "signed", "both", { transform: "initiative", min: -99, max: 99 }),
    int("velocidad", "combatStats.speed", 0, 999),
    int("pg_maximos", "hitPoints.max", 0, 9999),
    int("pg_actuales", "hitPoints.current", 0, 9999),
    int("pg_temporales", "hitPoints.temporary", 0, 9999),
    int("dados_golpe_total", "combatStats.hitDice.total", 0, 20),
    entry("dados_golpe_tipo", "combatStats.hitDice.type"),
    int("dados_golpe_usados", "combatStats.hitDice.used", 0, 20),
    // Las tres casillas de cada fila representan un número de 0 a 3
    entry("muerte_exito_", "combatStats.deathSaves.successes", "dots", "both", { count: DEATH_SAVES }),
    entry("muerte_fallo_", "combatStats.deathSaves.failures", "dots", "both", { count: DEATH_SAVES })
];

// Armas equipadas del inventario, calculadas como en la pestaña Combate
const attacks = Array.from({ length: ATTACK_ROWS }, (_, i) => [
    entry(`ataque_${i + 1}_nombre`, `derived:attack.${i}.name`, "text", "export"),
    entry(`ataque_${i + 1}_bonificador`, `derived:attack.${i}.bonus`, "signed", "export"),
    entry(`ataque_${i + 1}_dano`, `derived:attack.${i}.damage`, "text", "export")
]).flat();

const narrative = [
    entry("rasgos_personalidad", "personality.traits"),
    entry("ideales", "personality.ideals"),
    entry("vinculos", "personality.bonds"),
    entry("defectos", "personality.flaws"),
    entry("idiomas", "proficiencies.languages", "list"),
    entry("otras_competencias", "proficiencies.other", "list"),
    entry("apariencia", "personality.appearance"),
    entry("aliados", "personality.allies"),
    entry("historia", "personality.backstory"),
    entry("rasgos_adicionales", "personality.featuresAndTraits"),
    entry("tesoro", "personality.treasure")
];

const physical = [
    ["edad", "age"], ["altura", "height"], ["peso", "weight"],
    ["ojos", "eyes"], ["piel", "skin"], ["pelo", "hair"]
].map(([es, key]) => entry(es, `physical.${key}`));

// En la hoja en español: PC = cobre, PP = plata, PO = oro
const coins = [
    int("monedas_cobre", "copper", 0, MAX_COINS),
    int("monedas_plata", "silver", 0, MAX_COINS),
    int("monedas_oro", "gold", 0, MAX_COINS)
];

const spellcasting = [
    entry("conjuros_clase", "derived:spellcastingClass", "text", "export"),
    entry("conjuros_aptitud", "spellcasting.ability", "enum", "both", { labels: "ability" }),
    int("conjuros_cd", "spellcasting.saveDC", 0, 99),
    entry("conjuros_ataque", "spellcasting.attackBonus", "signed", "both", { min: -99, max: 99 }),
    ...SPELL_LINES.slice(1).flatMap((_, i) => [
        int(`espacios_${i + 1}_total`, `spellcasting.spellSlots.level${i + 1}.total`, 0, 99),
        int(`espacios_${i + 1}_gastados`, `spellcasting.spellSlots.level${i + 1}.used`, 0, 99)
    ])
];

export const FIELD_MAP = [
    ...identity, ...abilities, ...skills, ...combat, ...attacks,
    ...narrative, ...physical, ...coins, ...spellcasting
];

/**
 * Inventario: un objeto por línea, con el formato "2 x Nombre".
 * Al importar se busca cada nombre en el catálogo de objetos.
 */
export const INVENTORY_MAP = { field: "equipo", path: "inventory", direction: "both" };

/**
 * Conjuros conocidos, agrupados por nivel. Al importar se busca cada nombre en
 * el catálogo de hechizos. Los trucos no tienen casilla de preparado.
 */
export const SPELL_MAP = SPELL_LINES.map((count, level) => ({
    level,
    path: "spellcasting.spellsKnown",
    lines: Array.from({ length: count }, (_, i) =>
        level === 0
            ? { name: `truco_${i + 1}` }
            : { name: `conjuro_${level}_${i + 1}`, prepared: `conjuro_${level}_${i + 1}_preparado` })
}));

/** Campos de la hoja sin equivalente en el modelo: se ignoran al importar. */
export const UNMAPPED_FIELDS = [
    "monedas_electro",
    "monedas_platino",
    "organizacion_nombre",
    "rasgos_atributos",
    "ataques_notas"
];

/** Datos del modelo que no se escriben en la hoja. */
export const MODEL_ONLY = [
    "inventory[].durability",
    "inventory[].notes",
    "inventory[].equipped",
    "spellcasting.spellsKnown[].notes",
    "combatStats.passivePerceptionBonus (incluido en la percepción pasiva)",
    "diary",
    "avatar",
    "characterSheet"
];

/** Todos los nombres de campo cubiertos por el mapeo. */
export const mappedFieldNames = () => [
    ...FIELD_MAP.flatMap(m => m.type === "dots"
        ? Array.from({ length: m.count }, (_, i) => `${m.field}${i + 1}`)
        : [m.field]),
    INVENTORY_MAP.field,
    ...SPELL_MAP.flatMap(g => g.lines.flatMap(l => [l.name, l.prepared].filter(Boolean))),
    ...UNMAPPED_FIELDS
];
