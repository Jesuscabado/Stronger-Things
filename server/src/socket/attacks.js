/**
 * Ataques del combate en vivo: qué puede usar cada combatiente y cómo se
 * resuelve una tirada. Sin base de datos ni sockets.
 */
import { abilityMod, equippedWeapons, proficiencyBonus, weaponAttackBonus } from "../shared/dndCalc.js";
import { ownsCharacter } from "./combatRules.js";

const DICE = /^(\d{1,2})d(\d{1,3})([+-]\d{1,3})?$/;

/** "1d8 + 3" → { count, sides, mod }. Un número suelto es daño fijo. null si no se entiende. */
export const parseDice = (formula) => {
    const text = String(formula ?? "").replace(/\s+/g, "").replace(/−/g, "-").toLowerCase();
    if (/^\d{1,3}$/.test(text)) return { count: 0, sides: 0, mod: Number(text) };
    const match = text.match(DICE);
    if (!match || Number(match[2]) < 2) return null;
    return { count: Number(match[1]), sides: Number(match[2]), mod: Number(match[3] ?? 0) };
};

const die = (sides, random) => Math.floor(random() * sides) + 1;

/** Tira el daño; en un crítico se doblan los dados, no el modificador. */
export const rollDamage = (formula, critical, random = Math.random) => {
    const dice = parseDice(formula);
    if (!dice) return null;
    let total = dice.mod;
    for (let i = 0; i < dice.count * (critical ? 2 : 1); i++) total += die(dice.sides, random);
    return Math.max(0, total);
};

const withMod = (damage, mod) => (mod ? `${damage}${mod > 0 ? "+" : ""}${mod}` : damage);

const DAMAGE_IN_TEXT = /\((\d+d\d+(?:\s*[+\-−]\s*\d+)?)\)\s*de daño(?:\s+(?:de\s+)?(\p{L}+))?/u;

export const monsterAttacks = (monster) =>
    (monster?.actions ?? [])
        .filter(a => Number.isFinite(a.attackBonus))
        .map(a => {
            const text = a.damage ? null : a.description?.match(DAMAGE_IN_TEXT);
            return {
                id:         String(a._id),
                name:       a.name,
                bonus:      a.attackBonus,
                damage:     a.damage || text?.[1] || "",
                damageType: a.damageType || text?.[2] || ""
            };
        });

// Los trucos suben de dado según el nivel del personaje; el resto, al nivel base
const spellDamage = (spell, level) => {
    const table = Object.entries(spell.damageAtSlot instanceof Map ? Object.fromEntries(spell.damageAtSlot) : spell.damageAtSlot ?? {});
    const rank = ([key]) => Number(key.replace(/\D/g, ""));
    table.sort((a, b) => rank(a) - rank(b));
    if (spell.level === 0) return table.filter(row => rank(row) <= level).at(-1)?.[1] ?? table[0]?.[1];
    return table[0]?.[1];
};

const IS_SPELL_ATTACK = /ataque (?:de|con) (?:conjuro|hechizo)|spell attack/i;

export const characterAttacks = (character) => {
    if (!character) return [];

    const weapons = equippedWeapons(character).map(item => {
        const props = item.baseObject.stats.properties ?? [];
        const bonus = weaponAttackBonus(character, item);
        return {
            id:         String(item._id),
            name:       item.customName || item.baseObject.name,
            bonus,
            // al daño se le suma la característica, sin la competencia
            damage:     withMod(item.baseObject.stats.damage, bonus - proficiencyBonus(character.level)),
            damageType: item.baseObject.stats.damageType ?? "",
            properties: props
        };
    });

    const casting = character.spellcasting ?? {};
    const spellBonus = casting.attackBonus ||
        proficiencyBonus(character) + abilityMod(character.abilityScores?.[casting.ability]);

    const spells = (casting.spellsKnown ?? [])
        .map(known => known.spell)
        .filter(spell => spell?.name && IS_SPELL_ATTACK.test(spell.description ?? ""))
        .map(spell => ({
            id:         String(spell._id),
            name:       spell.name,
            bonus:      spellBonus,
            damage:     spellDamage(spell, character.level ?? 1) ?? "",
            damageType: spell.damageType ?? ""
        }));

    return [...weapons, ...spells].map(({ properties, ...attack }) => attack);
};

/** El jugador ataca con su personaje y en su turno; el DM, con cualquiera. */
export const canAttack = (member, combat, entry) => {
    if (!combat.active || !entry) return false;
    if (member.isDM) return true;
    return combat.entries[combat.currentIndex] === entry && ownsCharacter(member, entry.characterId);
};

/** Ataque escrito a mano, para lo que no esté en la ficha. */
export const customAttack = (custom) => {
    const name   = String(custom?.name ?? "").trim().slice(0, 60) || "Ataque";
    const bonus  = Number(custom?.bonus ?? 0);
    const damage = String(custom?.damage ?? "").trim();
    if (!Number.isInteger(bonus) || Math.abs(bonus) > 50) return null;
    if (damage && !parseDice(damage)) return null;
    return { name, bonus, damage, damageType: "" };
};

/**
 * Resuelve un ataque contra la CA del objetivo.
 * roll: { mode: "app", advantage: "normal"|"adv"|"dis" }
 *     | { mode: "manual", d20: 1-20, damageTotal? }   (dados físicos)
 * Devuelve null si la tirada no es válida.
 */
export const resolveAttack = (attack, targetAc, roll, random = Math.random) => {
    const manual = roll?.mode === "manual";
    let rolls;
    if (manual) {
        if (!Number.isInteger(roll.d20) || roll.d20 < 1 || roll.d20 > 20) return null;
        rolls = [roll.d20];
    } else {
        rolls = [die(20, random)];
        if (roll?.advantage === "adv" || roll?.advantage === "dis") rolls.push(die(20, random));
    }
    const natural = roll?.advantage === "dis" && !manual ? Math.min(...rolls) : Math.max(...rolls);
    const total = natural + attack.bonus;

    const outcome = natural === 20 ? "crit"
        : natural === 1 ? "miss"
        : !Number.isFinite(targetAc) ? "unknown"
        : total >= targetAc ? "hit" : "miss";

    let damage = 0;
    if (outcome !== "miss") {
        if (manual) {
            const given = Number(roll.damageTotal ?? 0);
            if (!Number.isInteger(given) || given < 0 || given > 999) return null;
            damage = given;
        } else {
            damage = rollDamage(attack.damage, outcome === "crit", random) ?? 0;
        }
    }

    return {
        name: attack.name, bonus: attack.bonus, damageType: attack.damageType,
        mode: manual ? "manual" : "app",
        rolls, natural, total, outcome, damage,
        // Un fallo no necesita confirmación; lo demás lo decide el DM
        status: outcome === "miss" ? "missed" : "pending"
    };
};

const LOG_LIMIT = 30;

/** Añade al registro, recortando solo lo ya resuelto. */
export const logAttack = (combat, record) => {
    combat.attacks ??= [];
    combat.attacks.push(record);
    while (combat.attacks.length > LOG_LIMIT) {
        const old = combat.attacks.findIndex(a => a.status !== "pending");
        if (old < 0) break;
        combat.attacks.splice(old, 1);
    }
};

/** El DM confirma (con el daño que decida) o descarta un ataque pendiente. */
export const settleAttack = (combat, attackId, apply, damage) => {
    const record = combat.attacks?.find(a => a.id === attackId && a.status === "pending");
    if (!record) return false;
    if (!apply) {
        record.status = "discarded";
        return true;
    }
    const target = combat.entries.find(e => e.tokenId === record.targetId);
    if (!target || !Number.isInteger(damage) || damage < 0) return false;
    target.hp.current = Math.max(0, target.hp.current - damage);
    record.damage = damage;
    record.status = "applied";
    return true;
};
