/**
 * Genera las máscaras de zonas de los retratos a partir de scripts/portrait-mask-rules.js.
 *
 *   node scripts/portrait-masks.js [id…] [--preview hoja.png]
 *
 * Sin ids procesa todos los retratos con regla. Escribe public/retratos/<id>.mask.png
 * (zona × 32 en el canal rojo) y las zonas de cada retrato en src/data/portraits.json.
 * Con --preview crea una hoja para revisar: original, zonas coloreadas y dos recoloreados.
 * Necesita ffmpeg.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RULES, ZONE } from "./portrait-mask-rules.js";
import { recolor, rgbToOklab } from "../src/utils/portraitColor.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "public", "retratos");
const LIST = join(ROOT, "src", "data", "portraits.json");
const SIZE = 256;
const MASK_STEP = 32;   // zona × 32 en el canal rojo (7 zonas caben en un byte)

const args = process.argv.slice(2);
const pi = args.indexOf("--preview");
const preview = pi >= 0 ? args.splice(pi, 2)[1] : null;
const ids = args.length ? args : Object.keys(RULES);

const readRgba = (file) => new Uint8ClampedArray(execFileSync("ffmpeg", ["-loglevel", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 26 }));
const writePng = (rgba, w, h, file) => execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", "-", file], { input: Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength) });

/** Rellena los huecos de una zona: un píxel sin zona rodeado (5 de 8 vecinos) de esa zona pasa a ella. */
const close = (mask, zone, passes = 3) => {
    for (let pass = 0; pass < passes; pass++) {
        const prev = new Uint8Array(mask);
        for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
            const i = y * SIZE + x;
            if (prev[i]) continue;
            let n = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && prev[i + dy * SIZE + dx] === zone) n++;
            if (n >= 5) mask[i] = zone;
        }
    }
};

/**
 * Fondo: desde los bordes, todos los píxeles sin zona conectados entre sí cuyo color se
 * parezca al del fondo (la mediana de la fila superior). No atraviesa las zonas ya marcadas.
 */
const fillBackground = (rgba, mask, tolerance = 0.07) => {
    const lab = (i) => rgbToOklab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    const top = Array.from({ length: SIZE }, (_, x) => lab(x));
    const ref = [0, 1, 2].map(k => top.map(c => c[k]).sort((a, b) => a - b)[SIZE >> 1]);
    const near = (i) => { const c = lab(i); return Math.hypot(c[0] - ref[0], c[1] - ref[1], c[2] - ref[2]) <= tolerance; };
    const stack = [];
    for (let k = 0; k < SIZE; k++) stack.push(k, (SIZE - 1) * SIZE + k, k * SIZE, k * SIZE + SIZE - 1);
    const seen = new Uint8Array(SIZE * SIZE);
    while (stack.length) {
        const i = stack.pop();
        if (seen[i]) continue;
        seen[i] = 1;
        if (mask[i] || !near(i)) continue;
        mask[i] = ZONE.background;
        const x = i % SIZE, y = (i / SIZE) | 0;
        if (x > 0) stack.push(i - 1);
        if (x < SIZE - 1) stack.push(i + 1);
        if (y > 0) stack.push(i - SIZE);
        if (y < SIZE - 1) stack.push(i + SIZE);
    }
};

const OVERLAY = { 1: [0, 255, 0], 2: [255, 0, 0], 3: [255, 255, 0], 4: [0, 255, 255], 5: [40, 80, 255], 6: [255, 0, 255], 7: [255, 140, 0] };
const TEST = [
    { skin: "#e8b896", hair: "#1d1a1a", eyes: "#3a8fd9", horns: "#3a3030", armor: "#d9a441", cloth: "#6a2a2a", background: "#16203a" },
    { skin: "#8fae8a", hair: "#efe0a8", eyes: "#d93a3a", horns: "#d9cdb8", armor: "#3a3a40", cloth: "#2a3f6a", background: "#3a1518" }
];

const list = JSON.parse(readFileSync(LIST, "utf8"));
const rows = [];
for (const id of ids) {
    const rule = RULES[id];
    const entry = list.find(p => p.id === id);
    if (!rule || !entry) { console.log(`⚠ ${id}: sin ${rule ? "retrato importado" : "regla"}`); continue; }
    const rgba = readRgba(join(DIR, `${id}.png`));
    const mask = new Uint8Array(SIZE * SIZE);
    for (let i = 0; i < mask.length; i++) {
        const [L, a, b] = rgbToOklab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
        mask[i] = rule({ x: i % SIZE, y: (i / SIZE) | 0, L, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 });
    }
    close(mask, ZONE.hair);
    fillBackground(rgba, mask);

    const png = new Uint8ClampedArray(SIZE * SIZE * 4);
    for (let i = 0; i < mask.length; i++) { png.fill(mask[i] * MASK_STEP, i * 4, i * 4 + 3); png[i * 4 + 3] = 255; }
    writePng(png, SIZE, SIZE, join(DIR, `${id}.mask.png`));
    entry.regions = [...new Set(mask)].filter(Boolean).sort();
    console.log(`✓ ${id}: ${entry.regions.map(z => Object.keys(ZONE)[z - 1]).join(", ")}`);

    if (preview) {
        const vis = new Uint8ClampedArray(rgba);
        for (let i = 0; i < mask.length; i++) {
            const c = OVERLAY[mask[i]];
            if (c) for (let k = 0; k < 3; k++) vis[i * 4 + k] = vis[i * 4 + k] * 0.35 + c[k] * 0.65;
        }
        rows.push([rgba, vis, ...TEST.map(t => recolor(rgba, mask, t))]);
    }
}
writeFileSync(LIST, JSON.stringify(list, null, 1) + "\n");

if (preview && rows.length) {
    const cols = rows[0].length;
    const sheet = new Uint8ClampedArray(SIZE * cols * SIZE * rows.length * 4);
    rows.forEach((row, r) => row.forEach((img, c) => {
        for (let y = 0; y < SIZE; y++) sheet.set(img.subarray(y * SIZE * 4, (y + 1) * SIZE * 4), ((r * SIZE + y) * SIZE * cols + c * SIZE) * 4);
    }));
    writePng(sheet, SIZE * cols, SIZE * rows.length, preview);
    console.log(`Hoja de revisión: ${preview}`);
}
