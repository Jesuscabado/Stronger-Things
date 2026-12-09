import { describe, it, expect } from "vitest";
import { sanitizeTemplate, tokenFromTemplate } from "../../src/shared/tokenTemplate.js";

const MONSTER = "64b000000000000000000001";

describe("tokens guardados", () => {
    it("guarda solo los campos que describen el token", () => {
        const { template } = sanitizeTemplate({
            name: "  Jefe orco ", kind: "monster", color: "#aa2200", tokenImg: "/assets-privados/orcos/ficha_n3.png",
            hp: { current: 12, max: 30 }, monster: { _id: MONSTER, name: "Orc" }, x: 3, y: 4, id: "abc"
        });
        expect(template).toEqual({
            name: "Jefe orco", kind: "monster", color: "#aa2200", tokenImg: "/assets-privados/orcos/ficha_n3.png",
            notes: "", hp: { current: 30, max: 30 }, monster: MONSTER
        });
    });

    it("rechaza lo que no es válido", () => {
        expect(sanitizeTemplate({ name: "", kind: "npc" }).error).toBeTruthy();
        expect(sanitizeTemplate({ name: "Ana", kind: "pc" }).error).toBeTruthy();
        expect(sanitizeTemplate({ name: "Ana", kind: "npc", tokenImg: "https://malo.example/x.png" }).error).toBeTruthy();
        expect(sanitizeTemplate({ name: "Ana", kind: "npc", tokenImg: "/assets-privados/../secreto.png" }).error).toBeTruthy();
    });

    it("corrige color, PG y vínculos que no encajan con el tipo", () => {
        const { template } = sanitizeTemplate({ name: "Cofre", kind: "object", color: "red", hp: { current: -4 }, monster: MONSTER });
        expect(template.color).toBe("#6b4226");
        expect(template.hp).toBeUndefined();
        expect(template.monster).toBeUndefined();
    });

    it("coloca una copia con los PG llenos en la casilla elegida", () => {
        const { template } = sanitizeTemplate({ name: "Lobo", kind: "monster", hp: { current: 3, max: 11 }, monster: MONSTER });
        expect(tokenFromTemplate(template, { x: 2, y: 5, id: "t1" })).toMatchObject({
            id: "t1", kind: "monster", name: "Lobo", x: 2, y: 5, hp: { current: 11, max: 11 }, monster: MONSTER
        });
    });
});
