import { describe, it, expect } from "vitest";
import { blockedCells, footprint, nextRotation, fullTerrain, grassTerrain, obstacleCells, scatterForest, WALL_TILE_IDS } from "../../src/shared/mapProps.js";
import { SCENES, generateScene, settleTokens } from "../../src/shared/mapGen.js";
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

describe("objetos grandes y muros", () => {
    it("ocupan un rectángulo centrado que crece hacia arriba", () => {
        expect(footprint({ x: 5, y: 5, bw: 3, bh: 2 })).toEqual(["4,5", "5,5", "6,5", "4,4", "5,4", "6,4"]);
        expect(footprint({ x: 5, y: 5, bw: 2 })).toEqual(["5,5", "6,5"]);
    });

    it("los muros pintados también cortan el paso", () => {
        const cells = obstacleCells({ terrain: [["wall-stone", "floor-wood", "mazmorra/muro"]], props: [{ x: 1, y: 1, blocks: true }] });
        expect(cells).toEqual(new Set(["1,1", "0,0", "2,0"]));
    });
});

describe("escenarios", () => {
    const make = (group, tag, extra = {}) => ({ id: `p/${tag ?? group}`, group, tag, blocks: true, blockW: 1, blockH: 1, ...extra });
    const catalog = [
        make("verde"), make("pantano"), make("restos"), make("plantas", "planta", { blocks: false }),
        make("ruinas", "ruina:a", { id: "p/ruina-grande", blockW: 3, blockH: 2 }), make("ruinas", "ruina:a"),
        make("tumbas", "tumba"), make("arboles-muertos", "arbol-muerto"), make("huesos", "huesos"), make("espinos", "espino", { blocks: false }),
        make("no-muertos", "garra"), make("no-muertos", "altar-oscuro", { blockW: 2 }),
        make("tesoro", "cofre"), make("tesoro", "oro", { blocks: false }), make("mazmorra", "almacen"), make("mazmorra", "escalera"),
        make("capilla", "banco", { blockW: 2 }), make("capilla", "altar"), make("capilla", "estatua"), make("capilla", "jarron"), make("capilla", "candelabro"),
        make("templo", "templo-fachada", { id: "p/templo", blockW: 5, blockH: 3 }), make("templo", "columna"), make("templo", "gargola"),
        make("templo", "columnata", { blockW: 3 }), make("templo", "vasija"), make("templo", "escombros", { blocks: false })
    ];

    // Casillas libres alcanzables desde la primera
    const regions = (terrain, props) => {
        const blocked = blockedCells(props);
        const free = new Set();
        terrain.forEach((row, y) => row.forEach((t, x) => !WALL_TILE_IDS.has(t) && !blocked.has(`${x},${y}`) && free.add(`${x},${y}`)));
        let count = 0;
        while (free.size) {
            const queue = [free.values().next().value];
            free.delete(queue[0]);
            while (queue.length) {
                const [x, y] = queue.pop().split(",").map(Number);
                for (const k of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (free.delete(k)) queue.push(k);
            }
            count++;
        }
        return count;
    };

    for (const { id } of SCENES) {
        it(`${id}: tamaño correcto, sin solapes y, si es interior, sin zonas aisladas`, () => {
            for (let seed = 1; seed <= 25; seed++) {
                const [cols, rows] = [[20, 15], [30, 20], [40, 30], [10, 8]][seed % 4];
                const { terrain, props } = generateScene(id, { assets: catalog, cols, rows, random: seeded(seed * 7919), newId });
                expect(terrain.length).toBe(rows);
                expect(terrain.every(r => r.length === cols)).toBe(true);
                const cells = props.flatMap(footprint);
                expect(new Set(cells).size).toBe(cells.length);
                for (const key of cells) {
                    const [x, y] = key.split(",").map(Number);
                    expect(x >= 0 && x < cols && y >= 0 && y < rows).toBe(true);
                }
                if (id !== "bosque") expect(regions(terrain, props)).toBe(1);
            }
        });
    }

    it("no genera sin assets ni en mapas diminutos", () => {
        expect(generateScene("mazmorra", { assets: [], cols: 20, rows: 15 })).toBeNull();
        expect(generateScene("bosque", { assets: catalog, cols: 6, rows: 6 })).toBeNull();
    });

    it("saca las fichas de los obstáculos sin amontonarlas", () => {
        const out = settleTokens([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 1 }], new Set(["0,0"]), 3, 2);
        expect(out).toEqual([{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 2, y: 1 }]);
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

describe("footprint con giro", () => {
    const sorted = (p) => footprint(p).sort();

    it("sin girar no cambia: 3×2 centrado en x, hacia arriba desde y", () => {
        expect(sorted({ x: 5, y: 5, bw: 3, bh: 2 })).toEqual(["4,4", "4,5", "5,4", "5,5", "6,4", "6,5"].sort());
    });

    it("a 90° un banco de 3×1 pasa a 1×3 sobre la misma casilla central", () => {
        expect(sorted({ x: 5, y: 5, bw: 3, bh: 1, rot: 90 })).toEqual(["5,4", "5,5", "5,6"]);
    });

    it("a 180° ocupa las mismas casillas", () => {
        expect(sorted({ x: 5, y: 5, bw: 3, bh: 2, rot: 180 })).toEqual(sorted({ x: 5, y: 5, bw: 3, bh: 2 }));
    });

    it("a 270° una pieza de 2×1 queda en 1×2 sin salirse por debajo", () => {
        expect(sorted({ x: 5, y: 5, bw: 2, bh: 1, rot: 270 })).toEqual(["5,4", "5,5"]);
    });

    it("nextRotation da la vuelta en los dos sentidos", () => {
        expect(nextRotation(270, 1)).toBe(0);
        expect(nextRotation(0, -1)).toBe(270);
        expect(nextRotation(undefined, 1)).toBe(90);
    });
});
