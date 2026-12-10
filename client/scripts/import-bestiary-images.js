/**
 * Importa ilustraciones del bestiario a client/public/bestiario/<srdIndex>.webp
 * y actualiza la lista de monstruos con imagen (src/data/bestiaryImages.json).
 *
 *   node scripts/import-bestiary-images.js <carpeta>
 *
 * Cada archivo de la carpeta debe llamarse como el srdIndex del monstruo
 * (wolf.png, adult-red-dragon.jpeg…). Se reducen a 512×512 y se pasan a WebP.
 * Necesita ffmpeg con libwebp.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SRD_ENVIRONMENTS } from "../../server/src/shared/monsterEnvironments.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "bestiario");
const LIST = join(ROOT, "src", "data", "bestiaryImages.json");
const SIZE = 512;

const src = process.argv[2];
if (!src || !existsSync(src)) {
    console.error("Uso: node scripts/import-bestiary-images.js <carpeta-con-imágenes>");
    process.exit(1);
}
mkdirSync(OUT, { recursive: true });

let done = 0;
const unknown = [];
for (const file of readdirSync(src)) {
    const ext = extname(file).toLowerCase();
    if (![".png", ".jpg", ".jpeg", ".webp"].includes(ext)) continue;
    const index = file.slice(0, -ext.length).toLowerCase();
    if (!SRD_ENVIRONMENTS[index]) { unknown.push(file); continue; }
    execFileSync("ffmpeg", [
        "-y", "-loglevel", "error", "-i", join(src, file),
        "-vf", `scale=${SIZE}:${SIZE}:force_original_aspect_ratio=decrease:flags=lanczos`,
        "-c:v", "libwebp", "-quality", "82", "-compression_level", "6",
        join(OUT, `${index}.webp`)
    ]);
    done++;
}

const all = readdirSync(OUT).filter(f => f.endsWith(".webp")).map(f => f.slice(0, -5)).sort();
writeFileSync(LIST, JSON.stringify(all, null, 1) + "\n");
console.log(`✓ ${done} importadas · ${all.length} monstruos con imagen en total`);
if (unknown.length) console.log(`⚠ Sin monstruo del SRD con ese nombre (renómbralos): ${unknown.join(", ")}`);
