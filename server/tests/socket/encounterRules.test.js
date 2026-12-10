import { describe, it, expect } from "vitest";
import { crXp, partyThresholds, encounterMultiplier, rateEncounter } from "../../src/shared/encounterMath.js";
import { buildEncounter, toneScore } from "../../src/shared/encounterBuilder.js";
import { ENVIRONMENT_IDS, SRD_ENVIRONMENTS, environmentsOf } from "../../src/shared/monsterEnvironments.js";

describe("encounterMath (Guía del DM)", () => {
    it("PX por VD", () => {
        expect(crXp("1/4")).toBe(50);
        expect(crXp("5")).toBe(1800);
        expect(crXp("raro")).toBe(0);
    });

    it("umbrales del grupo: 4 de nivel 3", () => {
        expect(partyThresholds(3, 4)).toEqual({ facil: 300, media: 600, dificil: 900, mortal: 1600 });
    });

    it("multiplicador por número de monstruos y tamaño del grupo", () => {
        expect(encounterMultiplier(1, 4)).toBe(1);
        expect(encounterMultiplier(4, 4)).toBe(2);
        expect(encounterMultiplier(1, 2)).toBe(1.5);
        expect(encounterMultiplier(4, 6)).toBe(1.5);
        expect(encounterMultiplier(0, 4)).toBe(0);
    });

    it("valora un encuentro: 4 lobos contra 4 de nivel 3 → fácil", () => {
        const r = rateEncounter([{ challengeRating: "1/4", count: 4 }, { challengeRating: "2", count: 0 }], 3, 4);
        expect(r).toMatchObject({ xp: 200, adjusted: 400, count: 4, difficulty: "facil" });
    });
});

describe("entornos del SRD", () => {
    it("todos los entornos son válidos", () => {
        for (const [index, envs] of Object.entries(SRD_ENVIRONMENTS)) {
            expect(envs.length, index).toBeGreaterThan(0);
            for (const e of envs) expect(ENVIRONMENT_IDS.has(e), `${index}: ${e}`).toBe(true);
        }
    });

    it("los del monstruo mandan sobre los del SRD", () => {
        expect(environmentsOf({ srdIndex: "wolf", environments: ["urbano"] })).toEqual(["urbano"]);
        expect(environmentsOf({ srdIndex: "wolf", environments: [] })).toEqual(SRD_ENVIRONMENTS.wolf);
        expect(environmentsOf({ name: "Propio" })).toEqual([]);
    });
});

const bestiary = [
    { _id: "1", name: "Lobo", srdIndex: "wolf", type: "Bestia", size: "Mediano", challengeRating: "1/4", alignment: "Sin alineamiento" },
    { _id: "2", name: "Lobo terrible", srdIndex: "dire-wolf", type: "Bestia", size: "Grande", challengeRating: "1", alignment: "Sin alineamiento" },
    { _id: "3", name: "Zombi", srdIndex: "zombie", type: "Muerto viviente", size: "Mediano", challengeRating: "1/4", alignment: "Neutral malvado" },
    { _id: "4", name: "Espectro", srdIndex: "specter", type: "Muerto viviente", size: "Mediano", challengeRating: "1", alignment: "Caótico malvado" },
    { _id: "5", name: "Bandido", srdIndex: "bandit", type: "Humanoide", size: "Mediano", challengeRating: "1/8", alignment: "Caótico neutral" },
    { _id: "6", name: "Sombra del bosque", type: "Muerto viviente", size: "Mediano", challengeRating: "1/2", alignment: "Caótico malvado", environments: ["bosque"] },
    { _id: "7", name: "Unicornio", srdIndex: "unicorn", type: "Celestial", size: "Grande", challengeRating: "5", alignment: "Legal bueno" }
];

describe("buildEncounter", () => {
    const opts = { environment: "bosque", tone: "siniestro", level: 3, size: 4, difficulty: "media", seed: 7 };

    it("respeta entorno y tono y cuadra la dificultad", () => {
        const r = buildEncounter(bestiary, opts);
        const enc = r.suggestions.filter(s => s.inEncounter);
        expect(enc.length).toBeGreaterThan(0);
        for (const s of r.suggestions) {
            const m = bestiary.find(b => b._id === s.monster._id);
            expect(environmentsOf(m)).toContain("bosque");
            expect(toneScore(m, "siniestro")).toBeGreaterThan(0);
        }
        const rating = rateEncounter(enc.map(s => ({ challengeRating: s.monster.challengeRating, count: s.count })), 3, 4);
        expect(["media", "dificil"]).toContain(rating.difficulty);
    });

    it("misma semilla, mismo resultado", () => {
        expect(buildEncounter(bestiary, opts)).toEqual(buildEncounter(bestiary, opts));
    });

    it("sin monstruos que encajen devuelve null", () => {
        expect(buildEncounter(bestiary, { ...opts, environment: "agua" })).toBeNull();
    });

    it("las alternativas no repiten monstruos del encuentro", () => {
        const r = buildEncounter(bestiary, { ...opts, environment: "", tone: "cualquiera" });
        const ids = r.suggestions.map(s => s.monster._id);
        expect(new Set(ids).size).toBe(ids.length);
    });
});
