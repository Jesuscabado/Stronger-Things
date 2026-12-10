/**
 * Encuentros sin IA: filtra el bestiario por entorno, puntúa cada monstruo por el
 * tono elegido y busca la combinación cuyos PX ajustados caen en la dificultad pedida.
 * Determinista con la misma semilla; otra semilla da otra combinación.
 */
import { crXp, crNumber, encounterMultiplier, targetRange, rateEncounter, DIFFICULTY_NAMES } from "./encounterMath.js";
import { environmentsOf, ENVIRONMENTS } from "./monsterEnvironments.js";

export const TONES = [
    { id: "cualquiera",   name: "Cualquiera" },
    { id: "siniestro",    name: "Siniestro" },
    { id: "salvaje",      name: "Salvaje" },
    { id: "sobrenatural", name: "Sobrenatural" },
    { id: "civilizado",   name: "Gente (bandidos, sectarios…)" }
];

const FIEND = new Set(["demon", "devil"]);
const isEvil  = (m) => /malvad|evil/i.test(m.alignment ?? "");
const isGood  = (m) => /buen|good/i.test(m.alignment ?? "") && !/non-good/i.test(m.alignment ?? "");
const isFiend = (m) => FIEND.has(m.subtype);

/** Cuánto encaja un monstruo con el tono (más es mejor; negativo, poco). */
export const toneScore = (m, tone) => {
    const t = m.type;
    switch (tone) {
        case "siniestro":
            return (t === "Muerto viviente" ? 3 : 0) + (isFiend(m) ? 3 : 0) + (t === "Aberración" ? 2 : 0)
                + (isEvil(m) ? 2 : 0) + (m.subtype === "enjambre" ? 1 : 0) + (t === "Monstruosidad" ? 1 : 0)
                - (t === "Celestial" || isGood(m) ? 4 : 0);
        case "salvaje":
            return (t === "Bestia" ? 3 : 0) + (t === "Monstruosidad" && !isFiend(m) ? 2 : 0)
                + (t === "Planta" || t === "Gigante" ? 1 : 0)
                + (["gnoll", "orc", "lizardfolk"].includes(m.subtype) ? 1 : 0)
                - (t === "Constructo" || t === "Celestial" ? 3 : 0);
        case "sobrenatural":
            return (["Hada", "Elemental", "Celestial", "Dragón"].includes(t) ? 3 : 0)
                + (t === "Aberración" || isFiend(m) ? 2 : 0) + (t === "Constructo" || t === "Muerto viviente" ? 1 : 0)
                - (t === "Bestia" ? 2 : 0);
        case "civilizado":
            return (t === "Humanoide" ? 3 : 0) + (t === "Constructo" ? 1 : 0) - (t === "Bestia" ? 1 : 0)
                - (t === "Dragón" || t === "Cieno" ? 2 : 0);
        default:
            return 0;
    }
};

// Generador pseudoaleatorio con semilla (mulberry32)
const seeded = (seed) => {
    let a = (Number(seed) || 1) >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const MAX_GROUP = 8;
const MAX_MINIONS = 6;

/** Qué tal caen unos PX ajustados en la franja buscada: 0 dentro, negativo según se alejan. */
const fit = (adjusted, [lo, hi]) => {
    if (adjusted >= lo && adjusted < hi) return 0;
    const gap = adjusted < lo ? (lo - adjusted) / lo : (adjusted - hi) / hi;
    return -10 * gap - 2;
};

const plural = (n, name) => `${n} × ${name}`;

/**
 * monsters: [{ _id, name, type, subtype, alignment, challengeRating, size, srdIndex, environments }]
 * options:  { environment, tone, level, size, difficulty, seed }
 */
export const buildEncounter = (monsters, { environment = "", tone = "cualquiera", level = 1, size = 4, difficulty = "media", seed = 1 } = {}) => {
    const random = seeded(seed);
    const range = targetRange(difficulty, level, size);
    const envName = ENVIRONMENTS.find(e => e.id === environment)?.name;

    const pool = monsters
        .filter(m => crXp(m.challengeRating) > 0 && crXp(m.challengeRating) < range[1])
        .filter(m => !environment || environmentsOf(m).includes(environment))
        .map(m => ({ m, tone: toneScore(m, tone), xp: crXp(m.challengeRating), jitter: random() * 2 }))
        .filter(c => tone === "cualquiera" || c.tone > 0);
    if (!pool.length) return null;

    const groupFor = (c) => {
        let best = null;
        for (let n = 1; n <= MAX_GROUP; n++) {
            const adjusted = c.xp * n * encounterMultiplier(n, size);
            const score = fit(adjusted, range) - (n > 5 ? (n - 5) * 0.3 : 0);
            if (!best || score > best.score) best = { n, adjusted, score };
        }
        return best;
    };

    // Opciones: un grupo del mismo monstruo, o un jefe con esbirros más débiles
    const options = [];
    for (const c of pool) {
        const g = groupFor(c);
        options.push({
            parts: [{ c, count: g.n, role: g.n === 1 ? "solitario" : "manada" }],
            score: g.score + c.tone + c.jitter
        });
    }
    const ranked = [...pool].sort((a, b) => (b.tone + b.jitter) - (a.tone + a.jitter)).slice(0, 25);
    for (const boss of ranked) {
        for (const minion of ranked) {
            if (minion.xp >= boss.xp || minion.m === boss.m) continue;
            for (let k = 2; k <= MAX_MINIONS; k++) {
                const adjusted = (boss.xp + minion.xp * k) * encounterMultiplier(k + 1, size);
                const sameKind = boss.m.type === minion.m.type ? 1 : 0;
                options.push({
                    parts: [{ c: boss, count: 1, role: "jefe" }, { c: minion, count: k, role: "esbirros" }],
                    score: fit(adjusted, range) + (boss.tone + minion.tone) / 2 + sameKind + 0.5 + (boss.jitter + minion.jitter) / 2
                });
            }
        }
    }
    options.sort((a, b) => b.score - a.score);
    const chosen = options[0];
    const inEncounter = new Set(chosen.parts.map(p => p.c.m));

    const reasonFor = (c, role) => {
        const bits = [c.m.subtype === "enjambre" ? "Enjambre" : c.m.type];
        if (envName) bits.push(`de ${envName.toLowerCase()}`);
        bits.push(`VD ${c.m.challengeRating}`);
        if (tone !== "cualquiera" && c.tone > 0) bits.push(`encaja con el tono ${TONES.find(t => t.id === tone).name.toLowerCase()}`);
        if (role === "jefe") bits.push("lidera el encuentro");
        if (role === "esbirros") bits.push("acompaña al jefe");
        return bits.join(" · ");
    };

    const suggestion = (c, count, role, inEnc) => ({
        monster: { _id: c.m._id, name: c.m.name, type: c.m.type, size: c.m.size, challengeRating: c.m.challengeRating, srdIndex: c.m.srdIndex, image: c.m.image },
        inEncounter: inEnc, count, role, reason: reasonFor(c, role)
    });

    const encounter = chosen.parts.map(p => suggestion(p.c, p.count, p.role, true));
    // Alternativas: los que mejor encajan solos, sin repetir los del encuentro
    const alternatives = options
        .filter(o => o.parts.length === 1 && !inEncounter.has(o.parts[0].c.m))
        .slice(0, 6)
        .map(o => suggestion(o.parts[0].c, o.parts[0].count, "alternativa", false));

    const rating = rateEncounter(encounter.map(s => ({ challengeRating: s.monster.challengeRating, count: s.count })), level, size);
    const toneWord = { siniestro: "siniestro", salvaje: "salvaje", sobrenatural: "sobrenatural", civilizado: "" }[tone] ?? "";
    const where = envName ? ` en ${envName.toLowerCase()}` : "";
    return {
        encounterName: `Encuentro${toneWord ? ` ${toneWord}` : ""}${where}`,
        summary: `${encounter.map(s => plural(s.count, s.monster.name)).join(" y ")}: ${rating.adjusted} PX ajustados, ` +
            `dificultad ${DIFFICULTY_NAMES[rating.difficulty].toLowerCase()} para ${size} aventurero${size === 1 ? "" : "s"} de nivel ${level}.`,
        suggestions: [...encounter, ...alternatives]
    };
};

/** VD más bajo primero (para mostrar listas ordenadas) */
export const byChallenge = (a, b) => crNumber(a.challengeRating) - crNumber(b.challengeRating);
