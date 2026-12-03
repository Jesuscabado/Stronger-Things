/**
 * Decoración de los mapas (árboles, tocones…): qué casillas bloquea y cómo se
 * reparte un bosque. Sin dependencias, lo usan el servidor y el cliente.
 * Cada objeto: { id, asset, x, y, flip, blocks }, con x/y en la casilla del tronco.
 */

export const blockedCells = (props = []) =>
    new Set(props.filter(p => p.blocks).map(p => `${p.x},${p.y}`));

export const FOREST_TYPES = [
    { id: "mixto",    name: "Mixto",    groups: ["verde", "pino", "pantano", "frutales", "flores", "otoño"] },
    { id: "verde",    name: "Verde",    groups: ["verde"] },
    { id: "pino",     name: "Pinos",    groups: ["pino"] },
    { id: "nevado",   name: "Nevado",   groups: ["nevado"] },
    { id: "otoño",    name: "Otoño",    groups: ["otoño"] },
    { id: "pantano",  name: "Pantano",  groups: ["pantano"] },
    { id: "palmeras", name: "Palmeras", groups: ["palmeras"] },
    { id: "quemado",  name: "Quemado",  groups: ["quemado"] }
];

// Separación mínima entre troncos, en casillas
export const DENSITIES = { poca: 5, media: 3.5, densa: 2.3 };

const DEBRIS_GROUP  = "restos";
const DEBRIS_CHANCE = 0.12;
const EDGE_DEPTH    = 3;

// Tierra y terreno natural se dejan libres: son los caminos
const PLANTABLE = new Set(["floor-grass", "floor-grass-stones", "floor-stone", "floor-stone-basic", "floor-stone-details"]);
const REPLACED_BY_GRASS = new Set(["floor-stone", "floor-stone-basic", "floor-stone-details", "wall-stone"]);

const wholeMap = (cols, rows) => ({ x: 0, y: 0, w: cols, h: rows });

const inside = (area, x, y) => x >= area.x && y >= area.y && x < area.x + area.w && y < area.y + area.h;

/** Suelo del tamaño de la rejilla; las casillas sin pintar cuentan como piedra. */
export const fullTerrain = (terrain = [], cols, rows) =>
    Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => terrain[y]?.[x] ?? "floor-stone"));

/** Cambia el suelo de piedra de la zona por hierba. terrain[fila][columna] */
export const grassTerrain = (terrain, area, random = Math.random) =>
    terrain.map((row, y) => row.map((tile, x) =>
        (!area || inside(area, x, y)) && REPLACED_BY_GRASS.has(tile)
            ? (random() < 0.07 ? "floor-grass-stones" : "floor-grass")
            : tile));

/**
 * Devuelve los objetos nuevos de un bosque. No planta sobre caminos, agua, muros
 * ni muebles, ni junto a una ficha, y respeta la decoración que ya haya.
 */
export const scatterForest = ({
    terrain, tokens = [], props = [], assets, type = "mixto", density = "media",
    area = null, edgesOnly = false, debris = true,
    random = Math.random, newId = () => crypto.randomUUID()
}) => {
    const rows = terrain.length;
    const cols = terrain[0]?.length ?? 0;
    const zone = area ?? wholeMap(cols, rows);
    const groups = FOREST_TYPES.find(t => t.id === type)?.groups ?? [];
    const trees = assets.filter(a => groups.includes(a.group));
    if (!trees.length) return [];
    const litter = debris ? assets.filter(a => a.group === DEBRIS_GROUP) : [];

    const cells = [];
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            if (!inside(zone, x, y) || !PLANTABLE.has(terrain[y][x])) continue;
            const depth = Math.min(x - zone.x, y - zone.y, zone.x + zone.w - 1 - x, zone.y + zone.h - 1 - y);
            if (edgesOnly && depth >= EDGE_DEPTH) continue;
            if (tokens.some(t => Math.abs(t.x - x) <= 1 && Math.abs(t.y - y) <= 1)) continue;
            cells.push({ x, y });
        }
    }
    for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
    }

    const gap = DENSITIES[density] ?? DENSITIES.media;
    const taken = props.map(p => ({ x: p.x, y: p.y }));
    const added = [];
    for (const cell of cells) {
        if (taken.some(p => Math.hypot(p.x - cell.x, p.y - cell.y) < gap)) continue;
        const pool = litter.length && random() < DEBRIS_CHANCE ? litter : trees;
        const asset = pool[Math.floor(random() * pool.length)];
        taken.push(cell);
        added.push({ id: newId(), asset: asset.id, x: cell.x, y: cell.y, flip: random() < 0.5, blocks: asset.blocks });
    }
    return added;
};
