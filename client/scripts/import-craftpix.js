/**
 * Importa los packs gratuitos de Craftpix (https://craftpix.net) que conoce,
 * directamente desde los zip descargados:
 *
 *   node scripts/import-craftpix.js [carpeta-de-descargas]
 *
 * Aquí solo hay recortes y nombres; las imágenes quedan en
 * public/assets-privados/, fuera de git. Necesita el programa `unzip`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, baseShape, treeShape, writeManifest } from "./lib/assets.js";
import { blit, crop, decodePng, encodePng, resize, trim } from "./lib/png.js";
import { TREE_KINDS } from "./lib/trees.js";

const downloads = process.argv[2] ?? ["Descargas", "Downloads"].map(d => join(homedir(), d)).find(existsSync);

const read = (dir, file) => decodePng(readFileSync(join(dir, file)));
const pngs = (dir, folder) => readdirSync(join(dir, folder)).filter(f => f.endsWith(".png") && !f.startsWith("."))
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }));

/** Piezas que un pack deja para los siguientes. */
const shared = {};

/** Colección de un pack: escribe cada imagen y anota su ficha. */
const collector = (pack) => {
    const target = join(ROOT, pack);
    rmSync(target, { recursive: true, force: true });
    mkdirSync(target, { recursive: true });
    const result = { assets: [], tiles: [], tokens: [], skins: [] };
    const counts = {};
    const save = (key, image) => {
        writeFileSync(join(target, `${key}.png`), encodePng(image));
        return `/assets-privados/${pack}/${key}.png`;
    };
    return {
        result,
        /** shape: "tree" o las opciones de baseShape */
        asset(group, label, image, shape = {}, { key, tag } = {}) {
            counts[label] = (counts[label] ?? 0) + 1;
            const id = key ?? `${label}_${counts[label]}`.normalize("NFD").replace(/\p{M}/gu, "").replace(/\W+/g, "_").toLowerCase();
            result.assets.push({
                id: `${pack}/${id}`, pack, group, tag, name: `${label} ${counts[label]}`,
                img: save(id, image),
                ...(shape === "tree" ? treeShape(image) : baseShape(image, shape))
            });
        },
        /** replaces: tiles de serie que dejan de ofrecerse porque este los sustituye */
        tile(key, name, category, image, replaces = []) {
            const middle = (Math.floor(image.h / 2) * image.w + Math.floor(image.w / 2)) * 4;
            const color = `#${image.data.subarray(middle, middle + 3).toString("hex")}`;
            result.tiles.push({ id: `${pack}/${key}`, pack, name, category, color, replaces, img: save(`tile_${key}`, resize(image, 32, 32)) });
        },
        /** Dibujo nuevo para un tile de serie, que conserva su id y su nombre */
        skin(id, image) {
            result.skins.push({ id, pack, img: save(`skin_${id}`, resize(image, 32, 32)) });
        },
        token(key, name, image, replaces = []) {
            const figure = trim(image);
            // centrada y con aire, para que el borde redondo de la ficha no la corte
            const side = Math.ceil(Math.max(figure.w, figure.h) * 1.15);
            const square = { w: side, h: side, data: Buffer.alloc(side * side * 4) };
            const left = Math.floor((side - figure.w) / 2);
            for (let y = 0; y < figure.h; y++) figure.data.copy(square.data, ((y + Math.floor((side - figure.h) / 2)) * side + left) * 4, y * figure.w * 4, (y + 1) * figure.w * 4);
            result.tokens.push({ id: `${pack}/${key}`, pack, name, replaces, img: save(`ficha_${key}`, square) });
        }
    };
};

// ─── Árboles ─────────────────────────────────────────────────────────────────
const trees = (dir, add) => {
    const folder = "PNG/Assets_separately/Trees_texture_shadow";
    for (const file of pngs(dir, folder)) {
        const name = file.slice(0, -4);
        const [, group, label] = TREE_KINDS.find(([re]) => re.test(name));
        add.asset(group, label, read(dir, `${folder}/${file}`), "tree", { key: name });
    }
};

// ─── Ruinas ──────────────────────────────────────────────────────────────────
const RUINS = {
    "Blue-gray": "azulada", "Brown-gray": "parda", Brown: "de ladrillo", Sand: "de arena",
    Snow: "nevada", Water: "inundada", White: "blanca", Yellow: "selvática"
};
const ruins = (dir, add) => {
    const folder = "PNG/Assets_texture_shadow";
    for (const file of pngs(dir, folder)) {
        const family = file.replace(/_ruins\d+\.png$/, "");
        add.asset("ruinas", `Ruina ${RUINS[family] ?? family}`, read(dir, `${folder}/${file}`), {}, { key: file.slice(0, -4), tag: `ruina:${family}` });
    }
};

// ─── No muertos / cementerio ─────────────────────────────────────────────────
const UNDEAD = [
    [/^Bones_/,        "huesos",         "Huesos",            {},                 "huesos"],
    [/^Broken_ ?tree/, "restos-muertos", "Tocón muerto",      {},                 "tocon-muerto"],
    [/^Crystal/,       "cristales",      "Cristal",           {},                 "cristal"],
    [/^Dead_arm/,      "no-muertos",     "Garra que emerge",  { blockW: 1, blockH: 1 }, "garra"],
    [/^Dead_tree/,     "arboles-muertos","Árbol seco",        "tree",             "arbol-muerto"],
    [/^Grave/,         "tumbas",         "Lápida",            { blocks: true },   "tumba"],
    [/^Lich/,          "no-muertos",     "Altar del liche",   {},                 "altar-oscuro"],
    [/^Pile_sculls/,   "huesos",         "Pila de calaveras", { blocks: true },   "calaveras"],
    [/^Plant/,         "plantas",        "Planta",            { blocks: false },  "planta"],
    [/^Rock/,          "rocas",          "Roca",              {},                 "roca"],
    [/^Ruin/,          "ruinas-oscuras", "Ruina oscura",      {},                 "ruina-oscura"],
    [/^Scull_door/,    "no-muertos",     "Portal de calavera",{},                 "altar-oscuro"],
    [/^Thorn/,         "espinos",        "Espino",            { blocks: false },  "espino"],
    [/^Tree/,          "arboles-muertos","Árbol marchito",    "tree",             "arbol-muerto"]
];
const undead = (dir, add) => {
    const folder = "PNG/Objects_separately";
    // el pack repite cada objeto con tres sombras: basta con una
    for (const file of pngs(dir, folder).filter(f => /shadow1[_.]/.test(f))) {
        const kind = UNDEAD.find(([re]) => re.test(file));
        if (!kind) continue;
        const [, group, label, shape, tag] = kind;
        add.asset(group, label, read(dir, `${folder}/${file}`), shape, { tag });
    }
    const ground = read(dir, "PNG/Ground_rocks.png");
    // la hoja no trae una casilla lisa: se compone con su color y una grieta suya
    const crack = crop(ground, 472, 248, 16, 16);
    const tally = new Map();
    for (let i = 0; i < crack.data.length; i += 4) {
        const colour = crack.data.readUInt32BE(i);
        tally.set(colour, (tally.get(colour) ?? 0) + 1);
    }
    const plain = { w: 32, h: 32, data: Buffer.alloc(32 * 32 * 4) };
    const base = [...tally].sort((a, b) => b[1] - a[1])[0][0];
    for (let i = 0; i < plain.data.length; i += 4) plain.data.writeUInt32BE(base, i);
    const cracked = { ...plain, data: Buffer.from(plain.data) };
    for (let y = 0; y < 16; y++) crack.data.copy(cracked.data, ((y + 8) * 32 + 8) * 4, y * 64, (y + 1) * 64);
    add.tile("suelo", "Tierra yerma", "terrain", plain);
    add.tile("suelo-grietas", "Tierra agrietada", "terrain", cracked);
    add.tile("losas", "Camino de losas", "terrain", crop(ground, 32, 136, 16, 16));
    // Construcciones animadas del pack (primer fotograma): van a la decoración, no son criaturas
    const monument = (label, file, w, h, key) =>
        add.asset("no-muertos", label, crop(read(dir, file), 0, 0, w, h), { blocks: true }, { key, tag: "altar-oscuro" });
    monument("Altar de calaveras", "PNG/Animation4.png", 80, 112, "altar_de_calaveras");
    monument("Mausoleo", "PNG/Animation5.png", 96, 112, "mausoleo");
    monument("Obelisco de calavera", "PNG/Animation6.png", 48, 80, "obelisco_de_calavera");
};

// ─── Mazmorra ────────────────────────────────────────────────────────────────
const one = { blockW: 1, blockH: 1 };
const loose = { blocks: false, blockW: 1, blockH: 1 };
const DUNGEON_OBJECTS = [
    ["mazmorra", "Escalera de piedra", { blockW: 1, blockH: 1 }, "escalera", [[14, 0, 32, 52], [59, 0, 35, 52]]],
    ["mazmorra", "Escala de madera",   loose, "escala",   [[98, 1, 12, 49], [114, 12, 12, 49]]],
    ["tesoro",   "Llave",              loose, "llave",    [[50, 0, 12, 8], [66, 4, 12, 8]]],
    ["tesoro",   "Cofre",              one,   "cofre",    [[135, 4, 19, 18], [167, 8, 19, 14], [133, 36, 21, 20], [163, 36, 29, 22]]],
    ["tesoro",   "Oro",                loose, "oro",      [[199, 7, 19, 17], [224, 7, 16, 12], [241, 8, 14, 10], [197, 38, 22, 17], [225, 40, 15, 13], [256, 49, 16, 12], [273, 49, 15, 13]]],
    ["mazmorra", "Cajas",              one,   "almacen",  [[258, 10, 25, 30], [290, 5, 28, 36], [328, 0, 19, 27], [320, 32, 29, 32], [39, 69, 19, 27], [66, 67, 13, 18], [119, 69, 19, 27], [146, 67, 13, 18]]],
    ["mazmorra", "Barriles",           one,   "almacen",  [[80, 64, 32, 24], [160, 64, 32, 24], [292, 48, 27, 30], [325, 64, 22, 29]]],
    ["mazmorra", "Vasijas",            one,   "almacen",  [[353, 3, 14, 19], [368, 0, 16, 24], [359, 32, 21, 24], [193, 64, 14, 19], [210, 67, 11, 16], [241, 64, 14, 19]]],
    ["mazmorra", "Trampilla",          loose, "trampilla",[[4, 69, 24, 24]]],
    ["mazmorra", "Escudos",            loose, "escudos",  [[353, 64, 30, 20]]]
];
// [nombre, x, y, bloquea, clave] en doors_lever_chest_animation.png (fotogramas de 32×27)
const DUNGEON_DOORS = [
    ["Puerta de madera",   0, 32, true,  "puerta_madera"],
    ["Puerta entreabierta", 64, 32, false, "puerta_entreabierta"],
    ["Puerta abierta",     128, 32, false, "puerta_abierta"],
    ["Reja",               0,  0, true,  "reja"],
    ["Reja levantada",     64,  0, false, "reja_levantada"],
    ["Arco",               128, 0, false, "arco"]
];
const dungeon = (dir, add) => {
    const sheet = read(dir, "PNG/Objects.png");
    for (const [group, label, shape, tag, boxes] of DUNGEON_OBJECTS) {
        for (const box of boxes) add.asset(group, label, crop(sheet, ...box), shape, { tag });
    }
    const walls = read(dir, "PNG/walls_floor.png");
    const floor = crop(walls, 0, 336, 32, 32);
    add.tile("suelo", "Suelo de mazmorra", "terrain", floor, ["floor-stone-basic"]);
    add.tile("suelo-claro", "Suelo de mazmorra claro", "terrain", crop(walls, 176, 336, 32, 32), ["floor-stone"]);
    add.tile("muro", "Muro de mazmorra", "wall", crop(walls, 16, 40, 16, 16), ["wall-stone"]);
    add.tile("techo", "Roca maciza", "wall", crop(walls, 20, 8, 16, 16), ["muro-piedra"]);

    // puertas, escaleras y cofre ocupan una casilla: se dibujan sobre el suelo
    const onFloor = (image) => {
        const scale = Math.min(1, 32 / Math.max(image.w, image.h));
        const fitted = scale < 1 ? resize(image, Math.round(image.w * scale), Math.round(image.h * scale)) : image;
        return blit({ ...floor, data: Buffer.from(floor.data) }, fitted, Math.floor((32 - fitted.w) / 2), Math.floor((32 - fitted.h) / 2));
    };
    const doors = read(dir, "PNG/doors_lever_chest_animation.png");
    // Puertas sueltas para la decoración (se pueden girar): marco de muro con el hueco transparente
    for (const [label, x, y, blocks, key] of DUNGEON_DOORS) {
        add.asset("puertas", label, crop(doors, x, y, 32, 27), { blocks, blockW: 1, blockH: 1 }, { key, tag: "puerta" });
    }
    add.skin("door", onFloor(crop(doors, 0, 32, 32, 32)));
    add.skin("puerta-piedra", onFloor(crop(doors, 0, 64, 32, 32)));
    add.skin("stairs-up", onFloor(crop(sheet, 14, 0, 32, 52)));
    add.skin("stairs-down", onFloor(crop(sheet, 4, 69, 24, 24)));
    add.skin("chest", onFloor(crop(sheet, 135, 4, 19, 18)));

    // tira de agua de 16 px de alto: se repite para llenar la casilla
    const strip = crop(read(dir, "PNG/Water_coasts_animation.png"), 128, 432, 32, 16);
    shared.water = { w: 32, h: 32, data: Buffer.concat([strip.data, strip.data]) };
    add.skin("water", shared.water);

    add.token("cofre", "Cofre", crop(sheet, 135, 4, 19, 18), ["/tiles/tokens/chest-close.png"]);
    add.token("tesoro", "Tesoro", crop(sheet, 163, 36, 29, 22), ["/tiles/tokens/cofre.png"]);
};

// ─── Capilla ─────────────────────────────────────────────────────────────────
const CHAPEL_OBJECTS = [
    ["capilla", "Estatua",     { blockW: 1, blockH: 1 }, "estatua", [[34, 4, 29, 72], [79, 5, 42, 72]]],
    ["capilla", "Banco",       { blockW: 2, blockH: 1 }, "banco",   [[139, 6, 49, 15]]],
    ["capilla", "Banco corto", one,                      "banco-corto", [[264, 6, 33, 15]]],
    ["capilla", "Jarrón",      one,                      "jarron",  [[40, 84, 18, 35], [103, 82, 15, 37], [162, 85, 18, 35]]],
    ["capilla", "Altar",       { blockW: 1, blockH: 1 }, "altar",   [[262, 100, 35, 24], [207, 132, 35, 24]]],
    ["capilla", "Mesa",        { blockW: 1, blockH: 1 }, "mesa",    [[143, 135, 35, 21], [262, 135, 35, 21]]],
    ["capilla", "Libro",       loose,                    "libro",   [[279, 84, 19, 12]]],
    ["capilla", "Icono",       loose,                    "icono",   [[15, 133, 11, 17], [79, 133, 11, 17]]]
];
const CHURCH_YARD = [
    ["capilla", "Fachada de capilla", { blockW: 4, blockH: 2 }, "fachada", [[0, 1, 127, 159]]],
    ["tumbas",  "Tumba de capilla",   { blocks: true, ...one }, "tumba",   [[169, 165, 15, 21], [199, 164, 17, 22], [231, 164, 17, 21], [167, 197, 17, 18], [199, 196, 17, 19], [135, 228, 16, 22], [167, 228, 16, 22], [199, 228, 17, 22]]],
    ["vallas",  "Verja",              { blocks: true, ...one }, "verja",   [[7, 160, 32, 48], [112, 160, 32, 32]]],
    ["plantas", "Flores",             loose,                    "flores",  [[104, 193, 14, 18], [135, 195, 16, 16], [39, 241, 19, 17], [70, 241, 19, 18], [7, 275, 18, 17], [71, 274, 19, 18]]]
];
const chapel = (dir, add) => {
    for (const [file, list] of [["PNG/Interior_objects.png", CHAPEL_OBJECTS], ["PNG/Exterior.png", CHURCH_YARD]]) {
        const sheet = read(dir, file);
        for (const [group, label, shape, tag, boxes] of list) {
            for (const box of boxes) add.asset(group, label, crop(sheet, ...box), shape, { tag });
        }
    }
    for (const [file, label, tag] of [["Candelabra.png", "Candelabro", "candelabro"], ["Candles.png", "Velas", "candelabro"]]) {
        add.asset("capilla", label, trim(crop(read(dir, `PNG/Animation/${file}`), 0, 0, 32, 32)), one, { tag });
    }
    const walls = read(dir, "PNG/Walls_Interior.png");
    add.tile("suelo", "Suelo de capilla", "terrain", crop(walls, 32, 496, 32, 32));
    add.tile("alfombra", "Alfombra azul", "terrain", crop(read(dir, "PNG/Interior_objects.png"), 8, 48, 16, 16));
    add.tile("muro", "Muro blanco", "wall", crop(walls, 56, 12, 16, 16));
    add.tile("techo", "Muro oscuro", "wall", crop(walls, 70, 282, 16, 16));

    const street = read(dir, "PNG/Walls_street.png");
    add.skin("floor-stone-details", crop(street, 224, 128, 32, 32));
    add.skin("wall-brick", crop(street, 56, 24, 16, 16));

    const interior = read(dir, "PNG/Interior_objects.png");
    const chapelFloor = crop(walls, 32, 496, 32, 32);
    add.skin("altar", blit({ ...chapelFloor, data: Buffer.from(chapelFloor.data) }, resize(crop(interior, 262, 100, 35, 24), 32, 22), 0, 5));

    const packed = "PNG/Animation_packed";
    add.token("sacerdote", "Sacerdote", crop(read(dir, `${packed}/Priest/Priest_Idle_front.png`), 0, 0, 32, 48));
    for (let i = 1; i <= 4; i++) {
        add.token(`monje${i}`, `Monje ${i}`, crop(read(dir, `${packed}/Monks/Monks_without_shadow/Mon${i}k_Idle_front-Sheet.png`), 0, 0, 32, 32));
    }
    // sin la cola, que en la hoja va separada del cuerpo
    add.token("dragon", "Dragón azul", crop(read(dir, "PNG/Animation/Dragon/Dragon_full-Sheet.png"), 64, 0, 192, 124));
};

// ─── Templo en ruinas ────────────────────────────────────────────────────────
const TEMPLE_OUTSIDE = [
    ["templo", "Templo",         { blockW: 5, blockH: 3 }, "templo-fachada", [[5, 226, 104, 121]]],
    ["templo", "Templo derruido",{ blockW: 5, blockH: 3 }, "templo-fachada", [[3, 1, 157, 143], [179, 1, 154, 129]]],
    ["templo", "Muro derruido",  { blockW: 5, blockH: 1 }, "muro-derruido",  [[3, 157, 157, 66], [179, 158, 154, 52]]],
    ["templo", "Columnata",      { blockW: 3, blockH: 1 }, "columnata",      [[116, 225, 107, 63], [117, 289, 104, 61]]],
    ["templo", "Columna",        { blocks: true, ...one }, "columna",        [[232, 224, 16, 31], [264, 232, 16, 23], [296, 238, 16, 17], [329, 237, 16, 18], [235, 278, 16, 31], [259, 286, 16, 23], [230, 336, 19, 33], [263, 344, 19, 25], [233, 390, 19, 33], [258, 398, 19, 25]]],
    ["templo", "Gárgola",        { blocks: true, ...one }, "gargola",        [[12, 360, 43, 93], [76, 360, 43, 93], [140, 368, 43, 85], [9, 472, 46, 95], [73, 472, 46, 95], [137, 480, 46, 88]]]
];
const TEMPLE_TREES = [[195, 439, 58, 70], [257, 433, 63, 79], [322, 439, 28, 35], [193, 513, 62, 79], [320, 518, 31, 36], [321, 562, 29, 29], [0, 578, 48, 59], [56, 580, 52, 56], [120, 583, 39, 49], [168, 598, 36, 51], [213, 599, 36, 38], [323, 596, 27, 23]];
const TEMPLE_INSIDE = [
    ["templo", "Estatua de dragón", { blockW: 3, blockH: 1 }, "dragon",     [[9, 8, 111, 82], [137, 8, 111, 82]]],
    ["templo", "Vasija de barro",   { blocks: true, ...one }, "vasija",     [[262, 1, 25, 29], [293, 6, 17, 22], [327, 36, 19, 25], [359, 6, 20, 22], [327, 68, 19, 25]]],
    ["templo", "Estandarte",        { blocks: true, ...one }, "estandarte", [[6, 108, 21, 43], [108, 108, 21, 43]]],
    ["templo", "Sarcófago",         { blockW: 1, blockH: 1 }, "sarcofago",  [[146, 109, 29, 46], [186, 109, 45, 46], [250, 109, 45, 46]]],
    ["tesoro", "Montón de oro",     loose,                    "oro",        [[311, 102, 29, 17], [356, 139, 22, 19], [15, 211, 38, 22]]],
    ["tesoro", "Cofre rojo",        one,                      "cofre-rojo", [[314, 197, 26, 24]]],
    ["templo", "Escombros",         loose,                    "escombros",  [[26, 167, 35, 35], [77, 169, 40, 30], [177, 198, 31, 21]]],
    ["huesos", "Restos",            loose,                    "huesos",     [[134, 199, 31, 21], [165, 232, 18, 14], [212, 202, 23, 16], [245, 207, 23, 14]]]
];
const temple = (dir, add) => {
    for (const [file, list] of [["PNG/Exterior_objects.png", TEMPLE_OUTSIDE], ["PNG/Objects_interior.png", TEMPLE_INSIDE]]) {
        const sheet = read(dir, file);
        for (const [group, label, shape, tag, boxes] of list) {
            for (const box of boxes) add.asset(group, label, crop(sheet, ...box), shape, { tag });
        }
    }
    const outside = read(dir, "PNG/Exterior_objects.png");
    for (const box of TEMPLE_TREES) add.asset("verde", "Árbol del templo", crop(outside, ...box), "tree");

    const ground = read(dir, "PNG/Tiles_exterior.png");
    const coasts = read(dir, "PNG/Water_coasts.png");
    const interior = read(dir, "PNG/Objects_interior.png");
    const copy = (image) => ({ ...image, data: Buffer.from(image.data) });
    // casilla de 32 px formada repitiendo una de 16
    const double = (image) => [[0, 0], [16, 0], [0, 16], [16, 16]].reduce((tile, [x, y]) => blit(tile, image, x, y), { w: 32, h: 32, data: Buffer.alloc(32 * 32 * 4) });

    const green = double(crop(ground, 176, 224, 16, 16));
    const dirt = double(crop(coasts, 16, 32, 16, 16));
    const sprig = crop(ground, 112, 128, 16, 16);
    const pebble = crop(interior, 13, 191, 10, 10);
    add.skin("floor-grass", blit(copy(green), sprig, 7, 9));
    add.skin("floor-grass-stones", blit(blit(copy(green), sprig, 14, 0), pebble, 6, 18));
    add.skin("floor-dirt", dirt);
    // césped con calvas: la hierba del pack tiene huecos que dejan ver la tierra
    add.skin("floor-terrain", blit(copy(dirt), crop(ground, 176, 144, 32, 32), 0, 0));

    // costas: piezas de orilla (tierra con hierba) sobre el agua
    const water = shared.water ?? { w: 32, h: 32, data: Buffer.alloc(32 * 32 * 4, Buffer.from("4072a8ff", "hex")) };
    const north = [crop(coasts, 192, 88, 32, 32), 0, 0];
    const south = [crop(coasts, 192, 70, 32, 32), 0, 0];
    const side = (x) => crop(coasts, x, 96, 16, 16);
    const west = [[side(144), 0, 0], [side(144), 0, 16]];
    const east = [[side(160), 16, 0], [side(160), 16, 16]];
    const shore = (...pieces) => pieces.reduce((tile, [image, x, y]) => blit(tile, image, x, y), copy(water));
    add.skin("floor-water-tierra-arriba", shore(north));
    add.skin("floor-water-tierra-arriba-dcha", shore(north, ...east));
    add.skin("floor-water-tierra-arriba-izq", shore(north, ...west));
    for (const [key, name, pieces] of [
        ["costa-s", "Agua (costa S)", [south]],
        ["costa-e", "Agua (costa E)", east],
        ["costa-o", "Agua (costa O)", west],
        ["costa-se", "Agua (costa SE)", [south, ...east]],
        ["costa-so", "Agua (costa SO)", [south, ...west]]
    ]) add.tile(key, name, "terrain", shore(...pieces));

    const walls = read(dir, "PNG/Walls_floor.png");
    add.tile("arena", "Tierra apisonada", "terrain", double(crop(walls, 48, 224, 16, 16)));

    add.token("fantasma", "Fantasma", crop(read(dir, "PNG/Ghost.png"), 0, 256, 96, 128), ["/tiles/tokens/fantasma.png"]);
    add.token("lider", "Líder sectario", crop(read(dir, "PNG/Leader_Idle.png"), 0, 0, 32, 32));
    for (let i = 1; i <= 6; i++) add.token(`sectario${i}`, `Sectario ${i}`, crop(read(dir, `PNG/Cultist${i}_Idle.png`), 0, 0, 32, 32));
    add.token("erudita", "Estudiosa", crop(read(dir, "PNG/Discoverer1_idle.png"), 0, 0, 48, 48));
    add.token("explorador", "Viejo aventurero", crop(read(dir, "PNG/Discoverer2_Idle.png"), 0, 0, 32, 32));
};

// ─── Caminos ─────────────────────────────────────────────────────────────────
const ROADS = ["Camino de adoquín", "Camino de ladrillo", "Camino de losas grises", "Camino de baldosa rojiza", "Camino de piedra clara"];
const roads = (dir, add) => {
    ROADS.forEach((name, i) => add.tile(`camino${i + 1}`, name, "terrain", crop(read(dir, `PNG_Tiled/Road${i + 1}.png`), 24, 24, 32, 32)));
};

// ─── Criaturas ───────────────────────────────────────────────────────────────
// primer fotograma en reposo, mirando al frente
const creatures = (names, file) => (dir, add) => names.forEach((name, i) =>
    add.token(`n${i + 1}`, name, crop(read(dir, file(i + 1)), 0, 0, 64, 64)));

const orcs = creatures(["Orco", "Orco guerrero", "Orco caudillo"], n => `PNG/Orc${n}/With_shadow/orc${n}_idle_with_shadow.png`);
const vampires = creatures(["Vampiro", "Vampiro alado", "Señor vampiro"], n => `PNG/Vampires${n}/With_shadow/Vampires${n}_Idle_with_shadow.png`);
const slimes = creatures(["Limo", "Limo óseo", "Limo ígneo"], n => `PNG/Slime${n}/With_shadow/Slime${n}_Idle_with_shadow.png`);

// ─── Importación ─────────────────────────────────────────────────────────────
const PACKS = [
    { pack: "arboles",    id: "385863", build: trees },
    { pack: "ruinas",     id: "934618", build: ruins },
    { pack: "cementerio", id: "695666", build: undead },
    { pack: "mazmorra",   id: "169442", build: dungeon },
    { pack: "capilla",    id: "477438", build: chapel },
    // después de la mazmorra: las costas usan su agua
    { pack: "templo",     id: "160005", build: temple },
    { pack: "caminos",    id: "574220", build: roads },
    { pack: "orcos",      id: "363992", build: orcs },
    { pack: "vampiros",   id: "208004", build: vampires },
    { pack: "limos",      id: "788364", build: slimes }
];

const files = readdirSync(downloads);
for (const { pack, id, build } of PACKS) {
    const zip = files.find(f => f.startsWith(`craftpix-net-${id}-`) && f.endsWith(".zip"));
    if (!zip) {
        console.log(`- ${pack}: no está el zip craftpix-net-${id}, se omite`);
        continue;
    }
    const dir = mkdtempSync(join(tmpdir(), `pack-${pack}-`));
    try {
        execFileSync("unzip", ["-q", join(downloads, zip), "-d", dir]);
        const add = collector(pack);
        build(dir, add);
        writeManifest(pack, add.result);
        const { assets, tiles, tokens, skins } = add.result;
        console.log(`✓ ${pack}: ${assets.length} objetos, ${tiles.length + skins.length} suelos y muros, ${tokens.length} fichas`);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}
