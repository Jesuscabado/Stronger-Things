/**
 * Importa una carpeta de PNG como decoración del editor de mapas.
 *
 *   node scripts/import-assets.js <carpeta-con-png> <nombre-del-pack>
 *
 * Copia las imágenes a public/assets-privados/ (fuera de git: muchas licencias
 * no permiten redistribuir los archivos) y actualiza su manifest.json.
 * Escala: 32 px de imagen = 1 casilla.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

// Prefijo del nombre de archivo → grupo y nombre visible (el primero que encaje)
const KINDS = [
    [/^snow_christm/i, "nevado",   "Pino nevado"],
    [/^snow/i,         "nevado",   "Árbol nevado"],
    [/^christmas/i,    "pino",     "Pino"],
    [/^autumn/i,       "otoño",    "Árbol de otoño"],
    [/^burned/i,       "quemado",  "Árbol quemado"],
    [/^broken/i,       "restos",   "Tocón o tronco"],
    [/^flower/i,       "flores",   "Árbol en flor"],
    [/^fruit/i,        "frutales", "Frutal"],
    [/^moss/i,         "pantano",  "Árbol con musgo"],
    [/^palm/i,         "palmeras", "Palmera"],
    [/^tree/i,         "verde",    "Árbol"]
];

const SOLID = 200;       // por debajo es sombra o borde suavizado
const TINY  = 20;        // objetos más pequeños que esto no cortan el paso

/** Decodifica un PNG RGBA de 8 bits sin entrelazar; null si es de otro tipo. */
const decodeRGBA = (buffer, width, height) => {
    if (buffer[24] !== 8 || buffer[25] !== 6 || buffer[28] !== 0) return null;
    const chunks = [];
    for (let at = 8; at < buffer.length;) {
        const length = buffer.readUInt32BE(at);
        if (buffer.toString("ascii", at + 4, at + 8) === "IDAT") chunks.push(buffer.subarray(at + 8, at + 8 + length));
        at += length + 12;
    }
    const raw = inflateSync(Buffer.concat(chunks));
    const stride = width * 4;
    const out = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
        const filter = raw[y * (stride + 1)];
        for (let i = 0; i < stride; i++) {
            const left = i >= 4 ? out[y * stride + i - 4] : 0;
            const up = y ? out[(y - 1) * stride + i] : 0;
            const corner = y && i >= 4 ? out[(y - 1) * stride + i - 4] : 0;
            const p = left + up - corner;
            const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
            const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
            const add = [0, left, up, (left + up) >> 1, paeth][filter];
            out[y * stride + i] = (raw[y * (stride + 1) + 1 + i] + add) & 255;
        }
    }
    return out;
};

/** Punto del tronco: centro de la base de la parte opaca. */
const measure = (buffer) => {
    const w = buffer.readUInt32BE(16);
    const h = buffer.readUInt32BE(20);
    const fallback = { w, h, anchorX: w / 2, anchorY: Math.max(h / 2, h - 16), blocks: Math.max(w, h) >= TINY };
    const pixels = decodeRGBA(buffer, w, h);
    if (!pixels) return fallback;

    const solid = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (pixels[(y * w + x) * 4 + 3] >= SOLID) solid.push([x, y]);
    if (!solid.length) return fallback;

    const xs = solid.map(p => p[0]);
    const ys = solid.map(p => p[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const height = maxY - minY + 1;
    const base = solid.filter(p => p[1] >= maxY - height * 0.15);
    const anchorX = Math.round(base.reduce((sum, p) => sum + p[0], 0) / base.length);
    const anchorY = Math.round(maxY - Math.min(10, height / 2));
    return { w, h, anchorX, anchorY, blocks: Math.max(maxX - minX, height) >= TINY };
};

const [source, pack] = process.argv.slice(2);
if (!source || !pack || !/^[a-z0-9-]+$/i.test(pack)) {
    console.error("Uso: node scripts/import-assets.js <carpeta-con-png> <nombre-del-pack (letras, números, guiones)>");
    process.exit(1);
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../public/assets-privados");
const target = join(root, pack);
mkdirSync(target, { recursive: true });

const files = readdirSync(source).filter(f => extname(f).toLowerCase() === ".png").sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
const counts = {};
const assets = files.map(file => {
    const name = basename(file, extname(file));
    const safe = name.replace(/[^\p{L}\p{N}_-]+/gu, "_");
    const [, group, label] = KINDS.find(([re]) => re.test(name)) ?? [null, pack, name.replace(/[_-]+/g, " ")];
    counts[label] = (counts[label] ?? 0) + 1;
    copyFileSync(join(source, file), join(target, `${safe}.png`));
    return {
        id: `${pack}/${safe}`, pack, group, name: `${label} ${counts[label]}`,
        img: `/assets-privados/${pack}/${safe}.png`,
        ...measure(readFileSync(join(source, file)))
    };
});

const manifestPath = join(root, "manifest.json");
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")).assets : [];
writeFileSync(manifestPath, JSON.stringify({ assets: [...previous.filter(a => a.pack !== pack), ...assets] }, null, 1));
console.log(`${assets.length} imágenes importadas en el pack "${pack}"`);
