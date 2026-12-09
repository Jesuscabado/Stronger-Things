import { describe, it, expect } from "vitest";
import { tileRow } from "../../src/services/mapService.js";

describe("tileRow (terreno de la IA, un carácter por casilla)", () => {
    it("traduce cada carácter a su tile", () => {
        expect(tileRow("#.~D#", 5)).toEqual(["wall-stone", "floor-stone", "water", "door", "wall-stone"]);
    });

    it("una fila corta se rellena por dentro y conserva el muro derecho", () => {
        const row = tileRow("#..#", 6);
        expect(row).toHaveLength(6);
        expect(row[5]).toBe("wall-stone");
        expect(row[4]).toBe("floor-stone");
    });

    it("una fila larga se recorta por dentro y conserva el muro derecho", () => {
        const row = tileRow("#.....#", 4);
        expect(row).toEqual(["wall-stone", "floor-stone", "floor-stone", "wall-stone"]);
    });

    it("acepta todavía filas como lista de IDs", () => {
        expect(tileRow(["lava", "water"], 2)).toEqual(["lava", "water"]);
    });
});
