/**
 * Escenarios completos (suelo, muros y decoración) a partir de los assets
 * importados. Todo es azar controlado: no usa IA. terrain[fila][columna].
 * Los assets se eligen por su `group` o su `tag` del manifiesto.
 */
import { WALL_TILE_IDS, footprint, makeProp, scatterForest } from "./mapProps.js";

const byGroup = (assets, ...groups) => assets.filter(a => groups.includes(a.group));
const byTag = (assets, ...tags) => assets.filter(a => tags.includes(a.tag));

export const SCENES = [
    { id: "bosque",     name: "Bosque con camino", needs: (a) => byGroup(a, "verde").length },
    { id: "ruinas",     name: "Ruinas",            needs: (a) => byGroup(a, "ruinas").length },
    { id: "cementerio", name: "Cementerio",        needs: (a) => byGroup(a, "tumbas").length && byGroup(a, "arboles-muertos").length },
    { id: "mazmorra",   name: "Mazmorra",          needs: (a) => byTag(a, "cofre").length },
    { id: "capilla",    name: "Capilla",           needs: (a) => byTag(a, "banco").length && byTag(a, "altar").length },
    { id: "templo",     name: "Templo en ruinas",  needs: (a) => byTag(a, "templo-fachada").length && byTag(a, "columna").length }
];

export const availableScenes = (assets) => SCENES.filter(s => s.needs(assets));

// ─── Lienzo ──────────────────────────────────────────────────────────────────

const createCanvas = ({ cols, rows, fill, random, newId }) => {
    const terrain = Array.from({ length: rows }, () => Array(cols).fill(fill));
    const props = [];
    const used = new Set(); // casillas ocupadas por decoración
    const reserved = new Set(); // casillas que deben quedar libres

    const int = (min, max) => min + Math.floor(random() * (max - min + 1));
    const pick = (list) => list[Math.floor(random() * list.length)];
    const inside = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
    const walkable = (x, y) => inside(x, y) && !WALL_TILE_IDS.has(terrain[y][x]);

    const solid = () => new Set(props.filter(p => p.blocks).flatMap(footprint));

    /** ¿Sigue pudiéndose llegar a todo el suelo libre si se bloquean estas casillas? */
    const stillConnected = (extra) => {
        const blocked = solid();
        extra.forEach(c => blocked.add(c));
        const free = [];
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) if (walkable(x, y) && !blocked.has(`${x},${y}`)) free.push(`${x},${y}`);
        }
        if (!free.length) return false;
        const pending = new Set(free);
        const queue = [free[0]];
        pending.delete(free[0]);
        while (queue.length) {
            const [x, y] = queue.pop().split(",").map(Number);
            for (const key of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) {
                if (pending.delete(key)) queue.push(key);
            }
        }
        return pending.size === 0;
    };

    /** Coloca un asset si cabe, no pisa nada y no deja zonas aisladas. */
    const place = (asset, x, y, { flip = false, onWalls = false } = {}) => {
        if (!asset) return false;
        const prop = makeProp(asset, x, y, newId(), flip);
        const cells = footprint(prop);
        const fits = cells.every(key => {
            const [cx, cy] = key.split(",").map(Number);
            return inside(cx, cy) && !used.has(key) && !reserved.has(key) && (onWalls || walkable(cx, cy));
        });
        if (!fits || (prop.blocks && !stillConnected(cells))) return false;
        cells.forEach(c => used.add(c));
        props.push(prop);
        return true;
    };

    /** Intenta colocar `count` objetos al azar en casillas que cumplan `where`. */
    const sprinkle = (list, count, where = () => true, gap = 0) => {
        if (!list.length) return;
        for (let tries = 0, done = 0; done < count && tries < count * 30; tries++) {
            const x = int(0, cols - 1);
            const y = int(0, rows - 1);
            if (!where(x, y)) continue;
            if (gap && props.some(p => Math.hypot(p.x - x, p.y - y) < gap)) continue;
            if (place(pick(list), x, y, { flip: random() < 0.5 })) done++;
        }
    };

    const fillRect = (x, y, w, h, tile) => {
        for (let cy = y; cy < y + h; cy++) {
            for (let cx = x; cx < x + w; cx++) if (inside(cx, cy)) terrain[cy][cx] = typeof tile === "function" ? tile() : tile;
        }
    };

    const reserve = (x, y) => reserved.add(`${x},${y}`);

    return { cols, rows, terrain, props, int, pick, random, inside, walkable, place, sprinkle, fillRect, reserve };
};

const meadow = (random) => () => random() < 0.07 ? "floor-grass-stones" : "floor-grass";

/** Camino de dos casillas de ancho que cruza el mapa serpenteando. */
const windingPath = (c, tile) => {
    let y = Math.floor(c.rows / 2);
    for (let x = 0; x < c.cols; x++) {
        if (x % 4 === 3) y = Math.max(2, Math.min(c.rows - 3, y + c.int(-1, 1)));
        for (const cy of [y - 1, y, y + 1]) c.reserve(x, cy);
        c.terrain[y][x] = tile;
        c.terrain[y - 1][x] = tile;
    }
};

const area = (c) => c.cols * c.rows;

// ─── Escenarios ──────────────────────────────────────────────────────────────

const forest = (assets, options) => {
    const c = createCanvas({ ...options, fill: "floor-grass" });
    c.fillRect(0, 0, c.cols, c.rows, meadow(c.random));
    windingPath(c, "floor-dirt");
    const common = { terrain: c.terrain, assets, type: "mixto", random: c.random, newId: options.newId };
    const border = scatterForest({ ...common, density: "densa", edgesOnly: true });
    c.props.push(...border, ...scatterForest({ ...common, density: "poca", props: border }));
    return c;
};

const ruinsScene = (assets, options) => {
    const c = createCanvas({ ...options, fill: "floor-grass" });
    c.fillRect(0, 0, c.cols, c.rows, meadow(c.random));
    for (let i = 0; i < area(c) / 90; i++) c.fillRect(c.int(0, c.cols - 4), c.int(0, c.rows - 3), c.int(2, 4), c.int(2, 3), "floor-terrain");
    // una sola familia de piedra para que el conjunto sea coherente; las de
    // agua, arena y nieve traen su propio suelo y no pegan sobre hierba
    const all = [...new Set(byGroup(assets, "ruinas").map(a => a.tag))];
    const grassy = all.filter(tag => !/:(Water|Sand|Snow)$/.test(tag));
    const families = grassy.length ? grassy : all;
    const family = c.pick(families);
    const stones = byTag(assets, family);
    const big = stones.filter(a => a.blockW >= 2);
    const inner = (x, y) => x > 1 && y > 2 && x < c.cols - 2 && y < c.rows - 1;
    c.sprinkle(big, Math.max(2, Math.round(area(c) / 130)), inner, 6);
    c.sprinkle(stones.filter(a => a.blockW < 2), Math.round(area(c) / 60), inner, 2.5);
    c.sprinkle(byGroup(assets, "verde", "pantano"), Math.round(area(c) / 45), (x, y) => x < 3 || y < 4 || x > c.cols - 4 || y > c.rows - 3, 2.5);
    c.sprinkle(byGroup(assets, "plantas"), Math.round(area(c) / 40));
    return c;
};

const graveyard = (assets, options) => {
    const c = createCanvas({ ...options, fill: "cementerio/suelo" });
    const midX = Math.floor(c.cols / 2);
    const midY = Math.floor(c.rows / 2);
    c.fillRect(0, 0, c.cols, c.rows, () => c.random() < 0.12 ? "cementerio/suelo-grietas" : "cementerio/suelo");
    c.fillRect(midX - 1, 0, 2, c.rows, "cementerio/losas");
    c.fillRect(0, midY - 1, c.cols, 2, "cementerio/losas");
    c.fillRect(midX - 3, midY - 3, 6, 6, "cementerio/losas");
    c.place(c.pick(byTag(assets, "altar-oscuro")), midX - 1, midY - 1);
    for (let x = 0; x < c.cols; x++) for (const y of [midY - 1, midY]) c.reserve(x, y);
    for (let y = 0; y < c.rows; y++) for (const x of [midX - 1, midX]) c.reserve(x, y);
    // hileras de lápidas con algún hueco
    const graves = byTag(assets, "tumba");
    for (let y = 3; y < c.rows - 2; y += 3) {
        for (let x = 2; x < c.cols - 2; x += 2) {
            const nearCentre = Math.abs(x - midX) < 5 && Math.abs(y - midY) < 5;
            if (!nearCentre && c.random() < 0.75) c.place(c.pick(graves), x, y);
        }
    }
    const onEdge = (x, y) => x < 3 || y < 3 || x > c.cols - 4 || y > c.rows - 3;
    c.sprinkle(byGroup(assets, "arboles-muertos"), Math.round(area(c) / 55), onEdge, 3);
    c.sprinkle(byGroup(assets, "huesos"), Math.round(area(c) / 60));
    c.sprinkle(byGroup(assets, "espinos", "restos-muertos"), Math.round(area(c) / 60));
    c.sprinkle(byGroup(assets, "no-muertos").filter(a => a.tag === "garra"), 3, undefined, 4);
    return c;
};

const dungeon = (assets, options) => {
    const c = createCanvas({ ...options, fill: "mazmorra/techo" });
    const rooms = [];
    const wanted = Math.max(3, Math.min(8, Math.round(area(c) / 90)));
    for (let tries = 0; tries < 300 && rooms.length < wanted; tries++) {
        const w = c.int(5, 8);
        const h = c.int(4, 6);
        if (c.cols - w - 1 < 1 || c.rows - h - 1 < 2) continue;
        const room = { x: c.int(1, c.cols - w - 1), y: c.int(2, c.rows - h - 1), w, h };
        const clash = rooms.some(r => room.x < r.x + r.w + 2 && r.x < room.x + room.w + 2 && room.y < r.y + r.h + 2 && r.y < room.y + room.h + 2);
        if (!clash) rooms.push(room);
    }
    if (!rooms.length) rooms.push({ x: 1, y: 2, w: c.cols - 2, h: c.rows - 3 });
    rooms.sort((a, b) => a.x - b.x);
    rooms.forEach(r => c.fillRect(r.x, r.y, r.w, r.h, "mazmorra/suelo"));

    // pasillos en L de dos casillas entre salas consecutivas
    const centre = (r) => ({ x: r.x + Math.floor(r.w / 2) - 1, y: r.y + Math.floor(r.h / 2) - 1 });
    const corridor = (x, y, w, h) => {
        for (let cy = y; cy < y + h; cy++) {
            for (let cx = x; cx < x + w; cx++) {
                if (!c.inside(cx, cy)) continue;
                if (c.terrain[cy][cx] === "mazmorra/techo") c.terrain[cy][cx] = "mazmorra/suelo-claro";
                c.reserve(cx, cy);
            }
        }
    };
    for (let i = 1; i < rooms.length; i++) {
        const a = centre(rooms[i - 1]);
        const b = centre(rooms[i]);
        corridor(Math.min(a.x, b.x), a.y, Math.abs(a.x - b.x) + 2, 2);
        corridor(b.x, Math.min(a.y, b.y), 2, Math.abs(a.y - b.y) + 2);
    }

    // la roca con suelo debajo enseña la cara del muro
    for (let y = 0; y < c.rows - 1; y++) {
        for (let x = 0; x < c.cols; x++) {
            if (c.terrain[y][x] === "mazmorra/techo" && !WALL_TILE_IDS.has(c.terrain[y + 1][x])) c.terrain[y][x] = "mazmorra/muro";
        }
    }

    const themes = [
        { list: byTag(assets, "cofre", "oro"), count: 4 },
        { list: byTag(assets, "almacen"), count: 5 },
        { list: byGroup(assets, "huesos"), count: 3 },
        { list: byTag(assets, "almacen", "escudos", "llave"), count: 3 }
    ];
    const edge = (r) => (x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h &&
        (x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1);
    rooms.forEach((room, i) => {
        if (i === 0) c.place(c.pick(byTag(assets, "escalera")), room.x + 1, room.y + 1);
        const theme = i === rooms.length - 1 ? themes[0] : c.pick(themes);
        c.sprinkle(theme.list, theme.count + 2, edge(room));
        c.sprinkle(byTag(assets, "almacen"), 2, edge(room));
    });
    return c;
};

const chapel = (assets, options) => {
    const c = createCanvas({ ...options, fill: "capilla/techo" });
    const width = Math.min(c.cols - 2, 18);
    const left = Math.floor((c.cols - width) / 2);
    const right = left + width - 1;
    const top = 1;
    const bottom = c.rows - 2;
    const aisle = left + Math.floor(width / 2) - 1;

    c.fillRect(left, top, width, 1, "capilla/muro");
    c.fillRect(left, top + 1, width, bottom - top, "capilla/suelo");
    c.fillRect(aisle, top + 3, 2, bottom - top - 2, "capilla/alfombra");
    c.fillRect(aisle, bottom + 1, 2, 1, "capilla/alfombra"); // entrada

    const [altar] = byTag(assets, "altar");
    const candle = () => c.pick(byTag(assets, "candelabro"));
    const statues = byTag(assets, "estatua");
    c.place(altar, aisle, top + 2);
    c.place(candle(), aisle - 1, top + 2);
    c.place(candle(), aisle + 2, top + 2);
    c.place(statues[0], aisle - 3, top + 2);
    c.place(statues[statues.length - 1], aisle + 4, top + 2);
    for (let y = top + 2; y <= bottom; y++) for (const x of [aisle, aisle + 1]) c.reserve(x, y);

    const [bench] = byTag(assets, "banco");
    for (let y = top + 5; y <= bottom - 1; y += 2) {
        // x es la casilla izquierda de cada banco de dos casillas
        for (let x = aisle - 2; x >= left + 1; x -= 3) c.place(bench, x, y);
        for (let x = aisle + 2; x + 1 <= right - 1; x += 3) c.place(bench, x, y);
    }
    const vases = byTag(assets, "jarron");
    for (let y = top + 3; y <= bottom; y += 4) {
        c.place(c.pick(vases), left, y);
        c.place(c.pick(vases), right, y);
    }
    return c;
};

const temple = (assets, options) => {
    const c = createCanvas({ ...options, fill: "floor-grass" });
    c.fillRect(0, 0, c.cols, c.rows, meadow(c.random));
    const midX = Math.floor(c.cols / 2);
    const plazaTop = 3;
    const plazaW = Math.min(c.cols - 4, 14);
    const plazaX = midX - Math.floor(plazaW / 2);
    const plazaH = Math.max(3, c.rows - plazaTop - 3);
    for (let i = 0; i < area(c) / 90; i++) c.fillRect(c.int(0, c.cols - 4), c.int(0, c.rows - 3), c.int(2, 4), c.int(2, 3), "floor-terrain");
    c.fillRect(plazaX, plazaTop, plazaW, plazaH, "floor-stone-details");
    c.fillRect(midX - 1, plazaTop, 2, c.rows - plazaTop, "floor-dirt"); // camino de entrada
    // la fachada (cinco casillas de ancho) preside la plaza
    c.place(c.pick(byTag(assets, "templo-fachada")), midX, plazaTop);
    for (let y = plazaTop + 1; y < c.rows; y++) for (const x of [midX - 1, midX]) c.reserve(x, y);
    // dos hileras de columnas flanquean el camino y las gárgolas vigilan la entrada
    const columns = byTag(assets, "columna");
    for (let y = plazaTop + 2; y < plazaTop + plazaH; y += 2) {
        for (const x of [midX - 3, midX + 2]) if (c.random() < 0.85) c.place(c.pick(columns), x, y);
    }
    const gargoyles = byTag(assets, "gargola");
    for (const [x, flip] of [[midX - 3, false], [midX + 2, true]]) c.place(c.pick(gargoyles), x, c.rows - 2, { flip });
    const inPlaza = (x, y) => x >= plazaX && x < plazaX + plazaW && y >= plazaTop && y < plazaTop + plazaH;
    c.sprinkle(byTag(assets, "columnata", "muro-derruido"), 2, inPlaza, 5);
    c.sprinkle(byTag(assets, "vasija", "sarcofago", "estandarte"), Math.round(area(c) / 60), inPlaza, 2);
    c.sprinkle(byTag(assets, "escombros", "huesos"), Math.round(area(c) / 60));
    c.sprinkle(byGroup(assets, "verde"), Math.round(area(c) / 30), (x, y) => !inPlaza(x, y), 2.5);
    return c;
};

const BUILDERS = { bosque: forest, ruinas: ruinsScene, cementerio: graveyard, mazmorra: dungeon, capilla: chapel, templo: temple };

/** → { terrain, props }, o null si el escenario no existe o faltan sus assets. */
export const generateScene = (id, { assets, cols, rows, random = Math.random, newId = () => crypto.randomUUID() }) => {
    if (!availableScenes(assets).some(s => s.id === id) || cols < 10 || rows < 8) return null;
    const { terrain, props } = BUILDERS[id](assets, { cols, rows, random, newId });
    return { terrain, props };
};

/** Lleva a la casilla libre más cercana las fichas que hayan quedado sobre un obstáculo. */
export const settleTokens = (tokens, obstacles, cols, rows) => {
    const taken = new Set();
    return tokens.map(token => {
        let best = null;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const key = `${x},${y}`;
                if (obstacles.has(key) || taken.has(key)) continue;
                const distance = Math.abs(x - token.x) + Math.abs(y - token.y);
                if (!best || distance < best.distance) best = { x, y, key, distance };
            }
        }
        if (!best) return token;
        taken.add(best.key);
        return { ...token, x: best.x, y: best.y };
    });
};
