import { describe, it, expect } from "vitest";
import { partyOf } from "../../src/services/encounterSuggestService.js";

describe("partyOf (grupo por defecto para sugerir monstruos)", () => {
    it("nivel medio redondeado y número de aventureros", () => {
        const campaign = { participants: [{ character: { level: 3 } }, { character: { level: 4 } }, { character: { level: 4 } }] };
        expect(partyOf(campaign)).toEqual({ size: 3, level: 4 });
    });

    it("sin aventureros: 4 de nivel 1", () => {
        expect(partyOf({ participants: [] })).toEqual({ size: 4, level: 1 });
    });

    it("ignora personajes sin nivel cargado", () => {
        expect(partyOf({ participants: [{ character: null }, { character: { level: 5 } }] })).toEqual({ size: 2, level: 5 });
    });
});

describe("translateType con enjambres del SRD", async () => {
    const { translateType, isSwarmType } = await import("../../src/services/translationService.js");
    it("un enjambre de bestias diminutas es Bestia", () => {
        expect(isSwarmType("swarm of Tiny beasts")).toBe(true);
        expect(translateType("swarm of Tiny beasts")).toBe("Bestia");
    });
    it("los tipos normales no cambian", () => {
        expect(translateType("humanoid")).toBe("Humanoide");
        expect(translateType("undead")).toBe("Muerto viviente");
        expect(isSwarmType("beast")).toBe(false);
    });
});
