/** Medidas de cada objeto y escritura del manifiesto que lee el editor. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SOLID, bounds } from "./png.js";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../public/assets-privados");

const CELL = 32;
const TINY = 20; // objetos más pequeños que esto no cortan el paso

/** Árboles: el punto de anclaje es el centro de la base del tronco; bloquea esa casilla. */
export const treeShape = (image) => {
    const { w, h } = image;
    const box = bounds(image);
    if (!box) return { w, h, anchorX: w / 2, anchorY: Math.max(h / 2, h - 16), blocks: Math.max(w, h) >= TINY, blockW: 1, blockH: 1 };
    const height = box.maxY - box.minY + 1;
    let sum = 0;
    let count = 0;
    for (let y = Math.ceil(box.maxY - height * 0.15); y <= box.maxY; y++) {
        for (let x = box.minX; x <= box.maxX; x++) {
            if (image.data[(y * w + x) * 4 + 3] >= SOLID) { sum += x; count++; }
        }
    }
    const anchorX = Math.round(sum / count);
    return {
        w, h, anchorX,
        anchorY: Math.round(box.maxY - Math.min(10, height / 2)),
        blocks: Math.max(box.maxX - box.minX + 1, height) >= TINY,
        blockW: 1, blockH: 1
    };
};

/**
 * Objetos sólidos (ruinas, muebles, rocas…): la base se apoya en el borde
 * inferior de su casilla y ocupan un rectángulo de blockW × blockH casillas,
 * centrado en x y creciendo hacia arriba.
 */
export const baseShape = (image, { blocks, blockW, blockH } = {}) => {
    const { w, h } = image;
    const box = bounds(image) ?? { minX: 0, maxX: w - 1, minY: 0, maxY: h - 1 };
    const solidW = box.maxX - box.minX + 1;
    const solidH = box.maxY - box.minY + 1;
    const width = blockW ?? Math.max(1, Math.round(solidW / CELL));
    const depth = blockH ?? Math.max(1, Math.round(solidH * 0.5 / CELL));
    const center = Math.round((box.minX + box.maxX + 1) / 2);
    // distancia del centro de la casilla ancla al centro del rectángulo ocupado
    const shift = (width / 2 - Math.floor((width - 1) / 2) - 0.5) * CELL;
    return {
        w, h, center,
        anchorX: center - shift,
        anchorY: box.maxY + 1 - CELL / 2 - 2,
        blocks: blocks ?? Math.max(solidW, solidH) >= TINY,
        blockW: width, blockH: depth
    };
};

/** Sustituye en el manifiesto todo lo que hubiera de ese pack. */
export const writeManifest = (pack, { assets = [], tiles = [], tokens = [], skins = [] }) => {
    const path = join(ROOT, "manifest.json");
    const previous = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
    const merge = (key, added) => [...(previous[key] ?? []).filter(a => a.pack !== pack), ...added];
    writeFileSync(path, JSON.stringify({ assets: merge("assets", assets), tiles: merge("tiles", tiles), tokens: merge("tokens", tokens), skins: merge("skins", skins) }, null, 1));
};
