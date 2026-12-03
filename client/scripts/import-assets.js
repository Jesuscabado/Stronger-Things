/**
 * Importa una carpeta de PNG sueltos como decoración del editor de mapas.
 *
 *   node scripts/import-assets.js <carpeta-con-png> <nombre-del-pack>
 *
 * Copia las imágenes a public/assets-privados/ (fuera de git: muchas licencias
 * no permiten redistribuir los archivos) y actualiza su manifest.json.
 * Escala: 32 px de imagen = 1 casilla. Para los packs de Craftpix ya
 * conocidos usa import-craftpix.js, que además recorta hojas de sprites.
 */
import { copyFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { ROOT, baseShape, treeShape, writeManifest } from "./lib/assets.js";
import { decodePng, pngSize } from "./lib/png.js";
import { TREE_KINDS } from "./lib/trees.js";

const [source, pack] = process.argv.slice(2);
if (!source || !pack || !/^[a-z0-9-]+$/i.test(pack)) {
    console.error("Uso: node scripts/import-assets.js <carpeta-con-png> <nombre-del-pack (letras, números, guiones)>");
    process.exit(1);
}

const target = join(ROOT, pack);
mkdirSync(target, { recursive: true });

const files = readdirSync(source).filter(f => extname(f).toLowerCase() === ".png").sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
const counts = {};
const assets = files.map(file => {
    const name = basename(file, extname(file));
    const safe = name.replace(/[^\p{L}\p{N}_-]+/gu, "_");
    const tree = TREE_KINDS.find(([re]) => re.test(name));
    const [, group, label] = tree ?? [null, pack, name.replace(/[_-]+/g, " ")];
    counts[label] = (counts[label] ?? 0) + 1;
    copyFileSync(join(source, file), join(target, `${safe}.png`));
    const buffer = readFileSync(join(source, file));
    const size = pngSize(buffer);
    // sin poder leer los píxeles se asume que la imagen está llena
    const image = decodePng(buffer) ?? { ...size, data: Buffer.alloc(size.w * size.h * 4, 255) };
    return {
        id: `${pack}/${safe}`, pack, group, name: `${label} ${counts[label]}`,
        img: `/assets-privados/${pack}/${safe}.png`,
        ...(tree ? treeShape(image) : baseShape(image))
    };
});

writeManifest(pack, { assets });
console.log(`${assets.length} imágenes importadas en el pack "${pack}"`);
