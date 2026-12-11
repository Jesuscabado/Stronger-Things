/**
 * Importa retratos para el editor de personajes.
 *
 *   node scripts/import-portraits.js <carpeta>
 *
 * Cada archivo debe llamarse <raza>-<clase>-<f|m>[-variante].(png|jpg|jpeg|webp),
 * con raza y clase en inglés como en el md de prompts: dwarf-paladin-m.png,
 * half-orc-barbarian-f-2.jpg… Se reducen a 256×256 (client/public/retratos/<id>.png)
 * y se añaden a src/data/portraits.json. Después hay que escribir su regla de zonas en
 * scripts/portrait-mask-rules.js y generar la máscara con scripts/portrait-masks.js.
 * Necesita ffmpeg.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CLASS_LABELS, RACE_LABELS } from "../../server/src/shared/dndLabels.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "retratos");
const LIST = join(ROOT, "src", "data", "portraits.json");
const SIZE = 256;

const slug = (s) => s.toLowerCase();
const RACES = Object.fromEntries(Object.keys(RACE_LABELS).map(k => [slug(k), k]));
const CLASSES = Object.fromEntries(Object.keys(CLASS_LABELS).map(k => [slug(k), k]));
const NAME = new RegExp(`^(${Object.keys(RACES).join("|")})-(${Object.keys(CLASSES).join("|")})-([fm])(?:-(\\d+))?$`);

const src = process.argv[2];
if (!src || !existsSync(src)) {
    console.error("Uso: node scripts/import-portraits.js <carpeta-con-retratos>");
    process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const list = existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")) : [];
const byId = new Map(list.map(p => [p.id, p]));
let done = 0;
const bad = [];
for (const file of readdirSync(src)) {
    const ext = extname(file).toLowerCase();
    if (![".png", ".jpg", ".jpeg", ".webp"].includes(ext)) continue;
    const id = file.slice(0, -ext.length).toLowerCase();
    const m = NAME.exec(id);
    if (!m) { bad.push(file); continue; }
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(src, file),
        "-vf", `scale=${SIZE}:${SIZE}:flags=area`, "-frames:v", "1", join(OUT, `${id}.png`)]);
    const prev = byId.get(id);
    byId.set(id, { id, race: RACES[m[1]], charClass: CLASSES[m[2]], gender: m[3], regions: prev?.regions ?? [] });
    done++;
}
const all = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(LIST, JSON.stringify(all, null, 1) + "\n");
console.log(`✓ ${done} retratos importados · ${all.length} en total · ${all.filter(p => p.regions.length).length} con máscara`);
if (bad.length) console.log(`⚠ Nombre no válido (usa raza-clase-f|m): ${bad.join(", ")}`);
