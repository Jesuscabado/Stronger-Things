import { describe, it, expect } from "vitest";
import { parseDice, rollDamage, monsterAttacks, characterAttacks, canAttack, customAttack, resolveAttack, settleAttack } from "../../src/socket/attacks.js";

const attack = { name: "Espada", bonus: 3, damage: "1d8+1", damageType: "cortante" };
const high = () => 0.999, low = () => 0;

describe("dados", () => {
    it("entiende las fórmulas y rechaza lo demás", () => {
        expect(parseDice("1d8 + 1")).toEqual({ count: 1, sides: 8, mod: 1 });
        expect(parseDice("5")).toEqual({ count: 0, sides: 0, mod: 5 });
        expect(parseDice("mucho")).toBeNull();
    });
    it("el crítico dobla los dados pero no el modificador", () => {
        expect(rollDamage("1d8+1", false, high)).toBe(9);
        expect(rollDamage("1d8+1", true, high)).toBe(17);
    });
});

describe("ataques disponibles", () => {
    it("saca el daño del texto si la acción del monstruo no lo trae", () => {
        const [a] = monsterAttacks({ actions: [
            { _id: "1", name: "Espada", attackBonus: 3, description: "Impacto: 5 (1d8 + 1) de daño cortante." },
            { _id: "2", name: "Rasgo", description: "sin ataque" }
        ] });
        expect(a).toMatchObject({ bonus: 3, damage: "1d8 + 1", damageType: "cortante" });
    });
    it("armas equipadas y conjuros de ataque del personaje", () => {
        const list = characterAttacks({
            level: 5, abilityScores: { strength: 16, dexterity: 10, intelligence: 18 },
            inventory: [{ _id: "w", equipped: true, baseObject: { name: "Maza", stats: { damage: "1d6" } } }],
            spellcasting: { ability: "intelligence", spellsKnown: [{ spell: { _id: "s", name: "Rayo", level: 0, description: "Realiza un ataque de conjuro a distancia", damageAtSlot: { char1: "1d10", char5: "2d10", char11: "3d10" } } }] }
        });
        expect(list).toEqual([
            { id: "w", name: "Maza", bonus: 6, damage: "1d6+3", damageType: "" },
            { id: "s", name: "Rayo", bonus: 7, damage: "2d10", damageType: "" }
        ]);
    });
});

describe("resolución", () => {
    it("compara con la CA y respeta 20 y 1 naturales", () => {
        expect(resolveAttack(attack, 13, { mode: "manual", d20: 10, damageTotal: 6 })).toMatchObject({ outcome: "hit", damage: 6, status: "pending" });
        expect(resolveAttack(attack, 14, { mode: "manual", d20: 10, damageTotal: 6 })).toMatchObject({ outcome: "miss", damage: 0, status: "missed" });
        expect(resolveAttack(attack, 40, { mode: "manual", d20: 20, damageTotal: 12 }).outcome).toBe("crit");
        expect(resolveAttack(attack, 1, { mode: "manual", d20: 1 }).outcome).toBe("miss");
        expect(resolveAttack(attack, 10, { mode: "manual", d20: 25 })).toBeNull();
    });
    it("con desventaja se queda con la peor tirada", () => {
        const values = [0.9, 0.1];
        expect(resolveAttack(attack, 10, { mode: "app", advantage: "dis" }, () => values.shift() ?? 0).natural).toBe(3);
    });
    it("valida el ataque a mano", () => {
        expect(customAttack({ bonus: 4, damage: "2d6" })).toMatchObject({ name: "Ataque", bonus: 4 });
        expect(customAttack({ bonus: 4, damage: "x" })).toBeNull();
    });
});

describe("permisos y confirmación", () => {
    const entries = [{ tokenId: "a", characterId: "c1", hp: { current: 10, max: 10 } }, { tokenId: "b", hp: { current: 11, max: 11 } }];

    it("el jugador solo ataca con su personaje en su turno", () => {
        const me = { isDM: false, characterId: "c1" };
        expect(canAttack(me, { active: true, currentIndex: 0, entries }, entries[0])).toBe(true);
        expect(canAttack(me, { active: true, currentIndex: 1, entries }, entries[0])).toBe(false);
        expect(canAttack(me, { active: true, currentIndex: 1, entries }, entries[1])).toBe(false);
    });
    it("el daño solo se aplica una vez, cuando el DM confirma", () => {
        const combat = { entries: structuredClone(entries), attacks: [{ id: "x", targetId: "b", status: "pending" }] };
        expect(settleAttack(combat, "x", true, 4)).toBe(true);
        expect(settleAttack(combat, "x", true, 4)).toBe(false);
        expect(combat.entries[1].hp.current).toBe(7);
    });
});
