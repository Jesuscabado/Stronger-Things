import { describe, it, expect } from "vitest";
import { blockedCells, fullTerrain, grassTerrain, scatterForest } from "../../src/shared/mapProps.js";
import { pathSteps, trackMovement } from "../../src/socket/combatRules.js";

const grass = (cols, rows) => Array.from({ length: rows }, () => Array(cols).fill("floor-grass"));
const assets = [
    { id: "p/arbol", group: "verde", blocks: true },
    { id: "p/ramita", group: "restos", blocks: false },
    { id: "p/nieve", group: "nevado", blocks: true }
];
// secuencia determinista
const seeded = (seed = 1) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let n = 0;
const newId = () => String(n++);

describe("obstáculos", () => {
    const tree = { x: 1, y: 0, blocks: true };

    it("solo bloquea lo marcado", () => {
        expect(blockedCells([tree, { x: 2, y: 2, blocks: false }])).toEqual(new Set(["1,0"]));
    });

    it("el camino rodea el tronco, pero el destino puede serlo", () => {
        const obstacles = blockedCells([tree]);
        expect(pathSteps({ x: 0, y: 0 }, { x: 2, y: 0 }, [], 3, 2, obstacles)).toBe(4);
        expect(pathSteps({ x: 0, y: 0 }, { x: 1, y: 0 }, [], 3, 2, obstacles)).toBe(1);
        expect(pathSteps({ x: 0, y: 0 }, { x: 2, y: 0 }, [], 3, 1, obstacles)).toBeNull();
    });

    it("el movimiento en combate cuenta el rodeo", () => {
        const combat = { active: true, currentIndex: 0, entries: [{ tokenId: "a", name: "Lyra", movement: { used: 0, max: 30 } }] };
        trackMovement(combat, { walls: [], props: [tree], grid: { cols: 3, rows: 2 } }, { id: "a", x: 0, y: 0 }, { x: 2, y: 0 });
        expect(combat.entries[0].movement.used).toBe(20);
    });
});

describe("generador de bosques", () => {
    it("respeta caminos, agua, fichas y la decoración existente", () => {
        const terrain = grass(20, 15);
        terrain[7] = Array(20).fill("floor-dirt");
        terrain[3] = Array(20).fill("water");
        const props = [{ x: 10, y: 11, blocks: true }];
        const tokens = [{ x: 4, y: 11 }];
        const added = scatterForest({ terrain, tokens, props, assets, type: "verde", density: "densa", random: seeded(5), newId });
        expect(added.length).toBeGreaterThan(5);
        for (const p of added) {
            expect([3, 7]).not.toContain(p.y);
            expect(Math.abs(p.x - 4) <= 1 && Math.abs(p.y - 11) <= 1).toBe(false);
            expect(Math.hypot(p.x - 10, p.y - 11)).toBeGreaterThanOrEqual(2.3);
            expect(p.asset).not.toBe("p/nieve");
        }
    });

    it("limita a la zona, a sus bordes, y quita restos si se pide", () => {
        const area = { x: 2, y: 2, w: 12, h: 10 };
        const added = scatterForest({ terrain: grass(20, 15), assets, area, edgesOnly: true, debris: false, density: "densa", random: seeded(9), newId });
        expect(added.length).toBeGreaterThan(0);
        for (const p of added) {
            expect(p.x >= 2 && p.x < 14 && p.y >= 2 && p.y < 12).toBe(true);
            expect(Math.min(p.x - 2, p.y - 2, 13 - p.x, 11 - p.y)).toBeLessThan(3);
            expect(p.asset).toBe("p/arbol");
        }
    });

    it("la densidad cambia la cantidad", () => {
        const count = (density) => scatterForest({ terrain: grass(30, 20), assets, density, random: seeded(3), newId }).length;
        expect(count("densa")).toBeGreaterThan(count("poca") * 2);
    });

    it("completa un suelo sin pintar al tamaño de la rejilla", () => {
        expect(fullTerrain([["water"]], 2, 2)).toEqual([["water", "floor-stone"], ["floor-stone", "floor-stone"]]);
    });

    it("la hierba sustituye piedra y muros solo en la zona", () => {
        const out = grassTerrain([["wall-stone", "floor-stone", "water"]], { x: 0, y: 0, w: 1, h: 1 }, () => 0.5);
        expect(out).toEqual([["floor-grass", "floor-stone", "water"]]);
    });
});
