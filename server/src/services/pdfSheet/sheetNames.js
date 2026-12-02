/**
 * Nombres compartidos por la plantilla (templateLayout.js) y el mapeo
 * (fieldMap.js), para que no puedan desincronizarse.
 */

// Clave del modelo → nombre usado en los campos del PDF
export const ABILITIES = [
    ["strength", "fuerza"],
    ["dexterity", "destreza"],
    ["constitution", "constitucion"],
    ["intelligence", "inteligencia"],
    ["wisdom", "sabiduria"],
    ["charisma", "carisma"]
];

// En el orden en que aparecen impresas en la hoja
export const SKILLS = [
    ["acrobatics", "acrobacias"],
    ["athletics", "atletismo"],
    ["arcana", "arcano"],
    ["deception", "engano"],
    ["history", "historia"],
    ["performance", "interpretacion"],
    ["intimidation", "intimidacion"],
    ["investigation", "investigacion"],
    ["sleightOfHand", "juego_manos"],
    ["medicine", "medicina"],
    ["nature", "naturaleza"],
    ["perception", "percepcion"],
    ["insight", "perspicacia"],
    ["persuasion", "persuasion"],
    ["religion", "religion"],
    ["stealth", "sigilo"],
    ["survival", "supervivencia"],
    ["animalHandling", "trato_animales"]
];

// Líneas impresas para cada nivel de conjuro (el nivel 0 son los trucos)
export const SPELL_LINES = [8, 13, 13, 13, 13, 9, 9, 9, 7, 7];

export const ATTACK_ROWS = 3;
export const DEATH_SAVES = 3;
