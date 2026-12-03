import { describe, it, expect } from "vitest";
import { parseSpeedFeet, buildEntries, combatResults, pathSteps, trackMovement, canEditHp, canEndTurn, resolveAccess } from "../../src/socket/combatRules.js";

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
    const campaign = { dm: "dm", participants: [{ character: { _id: "c1", user: "u1" } }] };

    it("deja entrar al DM y a participantes con permiso", () => {
        expect(resolveAccess({ campaign, user: { _id: "dm" } })).toEqual({ isDM: true, characterId: null });
        expect(resolveAccess({ campaign, user: { _id: "u1", features: ["campaigns"] }, requestedCharacterId: "ajeno" })).toEqual({ isDM: false, characterId: "c1" });
    });

    it("rechaza a quien no participa o no tiene permiso", () => {
        expect(resolveAccess({ campaign, user: { _id: "u2", features: ["campaigns"] } })).toBeNull();
        expect(resolveAccess({ campaign, user: { _id: "u1", features: [] } })).toBeNull();
    });
});

describe("fin de combate", () => {
    const entry = { tokenId: "a", characterId: "c1", hp: { current: 0, max: 18 }, conditions: ["prone"], deathSaves: { s: 1, f: 2 } };

    it("vuelca HP, estados y salvaciones a la ficha", () => {
        expect(combatResults([entry]).characters[0].set).toMatchObject({ "hitPoints.current": 0, conditions: ["prone"], "combatStats.deathSaves.failures": 2 });
    });

    it("el daño de los monstruos queda en la ficha del mapa", () => {
        const monster = { ...entry, tokenId: "b", characterId: null, hp: { current: 4, max: 11 } };
        expect(combatResults([monster]).tokens).toEqual([{ tokenId: "b", hp: { current: 4, max: 11 } }]);
    });
});

describe("movimiento", () => {
    const wall = { from: [1, 0], to: [1, 1] };

    it("rodea los muros", () => {
        expect(pathSteps({ x: 0, y: 0 }, { x: 1, y: 0 }, [], 3, 3)).toBe(1);
        expect(pathSteps({ x: 0, y: 0 }, { x: 1, y: 0 }, [wall], 3, 3)).toBe(3);
        expect(pathSteps({ x: 0, y: 0 }, { x: 1, y: 0 }, [wall], 3, 1)).toBeNull();
    });

    it("avisa al excederse, sin impedirlo, y solo en el turno propio", () => {
        const combat = { active: true, currentIndex: 0, entries: [{ tokenId: "a", name: "Lyra", movement: { used: 0, max: 10 } }] };
        const map = { walls: [], grid: { cols: 10, rows: 10 } };
        expect(trackMovement(combat, map, { id: "a", x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
        expect(trackMovement(combat, map, { id: "a", x: 2, y: 0 }, { x: 3, y: 0 })).toContain("15 de 10");
        expect(trackMovement(combat, map, { id: "z", x: 0, y: 0 }, { x: 5, y: 0 })).toBeNull();
    });
});
