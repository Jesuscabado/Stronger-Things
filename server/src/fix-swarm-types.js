/**
 * Corrige el tipo de los enjambres del SRD ya importados.
 *
 * El SRD los clasifica como "swarm of Tiny beasts" y la importación los dejaba
 * como "Humanoide". Este script les pone el tipo de sus criaturas (Bestia) y el
 * subtipo "enjambre". No toca nada más y se puede ejecutar varias veces.
 *
 *   npm run fix:swarms
 */
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";

import { connectMongo } from "./config/db.js";
import Monster from "./models/Monster.js";

// Todos los enjambres del SRD 5.1 son de bestias diminutas: swarm-of-rats, swarm-of-bats…
const SWARM_INDEX = /^swarm-of-/;

const main = async () => {
    await connectMongo();
    const swarms = await Monster.find({ srdIndex: SWARM_INDEX }, "srdIndex type subtype").lean();
    let fixed = 0;
    for (const m of swarms) {
        if (m.type === "Bestia" && m.subtype) continue;
        await Monster.updateOne({ _id: m._id }, { $set: { type: "Bestia", subtype: m.subtype || "enjambre" } });
        fixed++;
        console.log(`✓ ${m.srdIndex}: ${m.type} → Bestia (${m.subtype || "enjambre"})`);
    }
    console.log(`${fixed} de ${swarms.length} enjambres corregidos`);
    await mongoose.disconnect();
};

main().catch(async (err) => {
    console.error(err);
    await mongoose.disconnect();
    process.exit(1);
});
