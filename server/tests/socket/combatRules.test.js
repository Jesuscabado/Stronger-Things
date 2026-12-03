import { describe, it, expect } from "vitest";
import { parseSpeedFeet, buildEntries, canEditHp, canEndTurn, resolveAccess } from "../../src/socket/combatRules.js";

const tokens = [
    { id: "a", kind: "pc", name: "Lyra", character: { _id: "c1", name: "Lyra", hitPoints: { current: 11, max: 18 }, combatStats: { armorClass: 13, speed: 25 }, abilityScores: { dexterity: 16 } } },
    { id: "b", kind: "monster", name: "Hobgoblin", monster: { _id: "m1", name: "Hobgoblin", hitPoints: { average: 11 }, armorClass: 18, speed: ["walk 30 ft"], abilityScores: { dexterity: 12 } } },
    { id: "c", kind: "object", name: "Cofre" }
];

describe("parseSpeedFeet", () => {
    it("lee los formatos del bestiario", () => {
        expect(parseSpeedFeet(["walk 10 ft", "swim 40 ft"])).toBe(10);
        expect(parseSpeedFeet(["vuelo 60 ft", "20 ft"])).toBe(20);
        expect(parseSpeedFeet([])).toBe(30);
    });
});

describe("buildEntries", () => {
    const entries = buildEntries(tokens, [{ tokenId: "a", initiative: 5 }, { tokenId: "b", initiative: 15 }, { tokenId: "c", initiative: 20 }, { tokenId: "x" }]);

    it("ordena por iniciativa e ignora objetos y fichas inexistentes", () => {
        expect(entries.map(e => e.tokenId)).toEqual(["b", "a"]);
    });

    it("toma HP, CA y velocidad de la ficha", () => {
        expect(entries[0]).toMatchObject({ hp: { current: 11, max: 11 }, ac: 18, movement: { max: 30 } });
        expect(entries[1]).toMatchObject({ characterId: "c1", hp: { current: 11, max: 18 }, ac: 13, movement: { max: 25 } });
    });

    it("tira iniciativa con el bono de destreza si no llega", () => {
        expect(buildEntries(tokens, [{ tokenId: "a" }], () => 0)[0].initiative).toBe(4);
    });
});

describe("permisos", () => {
    const player = { isDM: false, characterId: "c1" };
    const combat = { active: true, currentIndex: 0, entries: [{ characterId: "c1" }, { characterId: null }] };

    it("el jugador solo toca sus HP y su turno", () => {
        expect(canEditHp(player, combat.entries[0])).toBe(true);
        expect(canEditHp(player, combat.entries[1])).toBe(false);
        expect(canEndTurn(player, combat)).toBe(true);
        expect(canEndTurn(player, { ...combat, currentIndex: 1 })).toBe(false);
    });
});

describe("resolveAccess", () => {
    const campaigns = [{ participants: [{ character: { _id: "c1", user: "u1" } }] }];
    const base = { mapDmId: "dm", campaigns };

    it("deja entrar al DM y a participantes con permiso", () => {
        expect(resolveAccess({ ...base, user: { _id: "dm" } })).toEqual({ isDM: true, characterId: null });
        expect(resolveAccess({ ...base, user: { _id: "u1", features: ["campaigns"] }, requestedCharacterId: "ajeno" })).toEqual({ isDM: false, characterId: "c1" });
    });

    it("rechaza a quien no participa o no tiene permiso", () => {
        expect(resolveAccess({ ...base, user: { _id: "u2", features: ["campaigns"] } })).toBeNull();
        expect(resolveAccess({ ...base, user: { _id: "u1", features: [] } })).toBeNull();
    });
});
