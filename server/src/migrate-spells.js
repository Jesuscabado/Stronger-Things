/**
 * Migración: convierte los hechizos guardados en formato crudo del SRD
 * (campos `desc`, `higher_level`, `casting_time`… y nombre en inglés) al
 * modelo actual, con descripción y nombre en español.
 *
 * Conserva el _id de cada hechizo, así que los personajes que ya lo
 * referencian no se rompen. Es idempotente: solo toca documentos crudos
 * (los que tienen el campo `index`).
 *
 * Requiere src/data/translations.json (no está en Git: cópialo al servidor).
 *
 *   node src/migrate-spells.js          # simulación (no escribe)
 *   node src/migrate-spells.js --apply  # aplica los cambios
 */
import dotenv from "dotenv";
dotenv.config();

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { connectMongo } from "./config/db.js";
import Spell from "./models/Spell.js";
import { mapSpell } from "./seedMappers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APPLY = process.argv.includes("--apply");
const RAW_FIELDS = ["index", "desc", "higher_level", "casting_time", "material",
    "attack_type", "damage", "subclasses", "url", "updated_at"];

const run = async () => {
    let translations;
    try {
        translations = JSON.parse(await fs.readFile(path.join(__dirname, "data", "translations.json"), "utf8"));
    } catch {
        console.error("❌ Falta src/data/translations.json (no está en Git; cópialo desde tu equipo).");
        process.exit(1);
    }

    await connectMongo();
    const raw = await Spell.collection.find({ index: { $exists: true } }).toArray();
    console.log(`🔧 ${raw.length} hechizos en formato crudo ${APPLY ? "(aplicando)" : "(simulación)"}\n`);

    let ok = 0, sinTraduccion = 0, fallidos = 0;
    for (const doc of raw) {
        try {
            const mapped = mapSpell(doc, translations);
            if (!translations.spells[doc.name]) sinTraduccion++;
            if (APPLY) {
                const update = (name) => Spell.collection.updateOne(
                    { _id: doc._id },
                    {
                        $set: { ...mapped, name, updatedAt: new Date() },
                        $unset: Object.fromEntries(RAW_FIELDS.map(f => [f, ""]))
                    }
                );
                try {
                    await update(mapped.name);
                } catch (err) {
                    // Dos hechizos con la misma traducción: el nombre es único, se añade el original.
                    if (err.code !== 11000) throw err;
                    const alt = `${mapped.name} (${doc.name})`;
                    await update(alt);
                    console.log(`   ⚠ nombre repetido: "${mapped.name}" → "${alt}"`);
                }
            }
            ok++;
        } catch (err) {
            fallidos++;
            console.warn(`   ✗ ${doc.name}: ${err.message}`);
        }
    }
    console.log(`📊 ${ok} convertidos | ${sinTraduccion} sin traducción (quedan en inglés) | ${fallidos} fallidos`);
    if (!APPLY) console.log("\nEjecuta con --apply para guardar los cambios.");
    await mongoose.disconnect();
};

run().catch(err => { console.error(err); process.exit(1); });
