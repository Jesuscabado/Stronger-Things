/**
 * Conversión de un hechizo del SRD (formato dnd5eapi) al modelo Spell.
 * Lo usan el seed (seed.js) y la migración (migrate-spells.js).
 */

export const SCHOOL_MAP = {
    "Abjuration":   "Abjuración",
    "Conjuration":  "Conjuración",
    "Divination":   "Adivinación",
    "Enchantment":  "Encantamiento",
    "Evocation":    "Evocación",
    "Illusion":     "Ilusión",
    "Necromancy":   "Nigromancia",
    "Transmutation":"Transmutación"
};

export const mapSpell = (apiSpell, translations) => {
    const t = translations.spells[apiSpell.name] || {};

    const components = { verbal: false, somatic: false, material: false, materialDesc: "" };
    if (Array.isArray(apiSpell.components)) {
        for (const c of apiSpell.components) {
            if (c === "V") components.verbal = true;
            if (c === "S") components.somatic = true;
            if (c === "M") components.material = true;
        }
    }
    if (apiSpell.material) components.materialDesc = apiSpell.material;

    const damageAtSlot = {};
    let damageType = "";
    if (apiSpell.damage) {
        const dtName = apiSpell.damage.damage_type?.name;
        if (dtName) damageType = translations.damageTypes[dtName] || dtName;
        for (const [k, v] of Object.entries(apiSpell.damage.damage_at_slot_level || {})) {
            damageAtSlot[k] = v;
        }
        for (const [k, v] of Object.entries(apiSpell.damage.damage_at_character_level || {})) {
            damageAtSlot[`char${k}`] = v;
        }
    }

    return {
        name:           t.name || apiSpell.name,
        nameOriginal:   apiSpell.name,
        description:    t.description || (Array.isArray(apiSpell.desc) ? apiSpell.desc.join("\n\n") : ""),
        atHigherLevels: t.atHigherLevels || (Array.isArray(apiSpell.higher_level) ? apiSpell.higher_level.join("\n\n") : ""),
        level:          apiSpell.level ?? 0,
        school:         SCHOOL_MAP[apiSpell.school?.name] || apiSpell.school?.name || "",
        castingTime:    apiSpell.casting_time || "1 acción",
        range:          apiSpell.range || "30 pies",
        duration:       apiSpell.duration || "Instantáneo",
        concentration:  !!apiSpell.concentration,
        ritual:         !!apiSpell.ritual,
        components,
        damageType,
        damageAtSlot,
        classes: Array.isArray(apiSpell.classes) ? apiSpell.classes.map(c => c.name) : [],
        isPublic: true
    };
};
