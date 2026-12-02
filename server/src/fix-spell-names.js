/**
 * Corrige hechizos cuya traducción al español estaba repetida en
 * translations.json (dos hechizos con el mismo nombre; el segundo no se
 * llegó a insertar y el primero se quedó con el nombre del otro).
 *
 * Afecta a 8 hechizos (datos completos en src/data/spells-fix.json):
 *   Dream/Sleep, Lightning Bolt/Scorching Ray, Mass Cure Wounds/Mass Heal,
 *   Raise Dead/Revivify.
 * Para cada uno, localiza el documento por `nameOriginal`: si existe le pone
 * el nombre correcto; si no existe, lo crea. Es idempotente.
 *
 *   node src/fix-spell-names.js          # simulación
 *   node src/fix-spell-names.js --apply  # aplica los cambios
 */
import dotenv from "dotenv";
dotenv.config();

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { connectMongo } from "./config/db.js";
import Spell from "./models/Spell.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APPLY = process.argv.includes("--apply");

const run = async () => {
    const fixes = JSON.parse(await fs.readFile(path.join(__dirname, "data", "spells-fix.json"), "utf8"));
    await connectMongo();
    console.log(`🔧 Corrección de nombres de hechizos ${APPLY ? "(aplicando)" : "(simulación)"}\n`);

    // Pasada 1: renombrar los que ya existen. Se repite porque un nombre puede
    // estar ocupado por otro de los 8 que aún no se ha renombrado.
    let pending = [];
    for (const fx of fixes) {
        const doc = await Spell.collection.findOne({ nameOriginal: fx.nameOriginal });
        if (doc) pending.push({ fx, doc });
        else console.log(`   + falta: ${fx.nameOriginal} → se creará como "${fx.name}"`);
    }
    for (let round = 0; round < 3 && pending.length; round++) {
        const next = [];
        for (const item of pending) {
            const { fx, doc } = item;
            if (doc.name === fx.name) { console.log(`   = ${fx.nameOriginal}: ya es "${fx.name}"`); continue; }
            if (!APPLY) { console.log(`   ~ ${fx.nameOriginal}: "${doc.name}" → "${fx.name}"`); continue; }
            try {
                await Spell.collection.updateOne({ _id: doc._id }, { $set: { name: fx.name, updatedAt: new Date() } });
                console.log(`   ~ ${fx.nameOriginal}: "${doc.name}" → "${fx.name}"`);
            } catch (err) {
                if (err.code !== 11000) throw err;
                next.push(item);        // nombre ocupado: reintentar en la siguiente ronda
            }
        }
        pending = next;
    }
    for (const { fx } of pending) console.warn(`   ✗ ${fx.nameOriginal}: el nombre "${fx.name}" está ocupado por otro hechizo`);

    // Pasada 2: crear los que faltan
    let creados = 0;
    for (const fx of fixes) {
        if (await Spell.collection.findOne({ nameOriginal: fx.nameOriginal })) continue;
        if (APPLY) {
            try {
                await Spell.create(fx);
                creados++;
                console.log(`   + creado: ${fx.name}`);
            } catch (err) {
                console.warn(`   ✗ ${fx.nameOriginal}: ${err.message}`);
            }
        }
    }
    console.log(`\n📊 ${creados} creados${APPLY ? "" : "  (ejecuta con --apply para guardar los cambios)"}`);
    await mongoose.disconnect();
};

run().catch(err => { console.error(err); process.exit(1); });
