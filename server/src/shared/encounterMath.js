/**
 * Dificultad de un encuentro según la Guía del DM de 5e (2014): PX por VD,
 * umbrales por nivel de personaje y multiplicador por número de monstruos.
 * Sin dependencias: lo usan el servidor y el cliente.
 */

const XP_BY_CR = {
    "0": 10, "1/8": 25, "1/4": 50, "1/2": 100,
    "1": 200, "2": 450, "3": 700, "4": 1100, "5": 1800, "6": 2300, "7": 2900, "8": 3900,
    "9": 5000, "10": 5900, "11": 7200, "12": 8400, "13": 10000, "14": 11500, "15": 13000,
    "16": 15000, "17": 18000, "18": 20000, "19": 22000, "20": 25000, "21": 33000, "22": 41000,
    "23": 50000, "24": 62000, "25": 75000, "26": 90000, "27": 105000, "28": 120000,
    "29": 135000, "30": 155000
};

// [fácil, media, difícil, mortal] por personaje, niveles 1-20
const THRESHOLDS = [
    [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500],
    [250, 500, 750, 1100], [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100],
    [550, 1100, 1600, 2400], [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500],
    [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200],
    [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]
];

export const DIFFICULTIES = [
    { id: "facil",   name: "Fácil" },
    { id: "media",   name: "Media" },
    { id: "dificil", name: "Difícil" },
    { id: "mortal",  name: "Mortal" }
];
const DIFFICULTY_INDEX = { facil: 0, media: 1, dificil: 2, mortal: 3 };

const MULTIPLIERS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5];

const clampInt = (v, min, max, fallback) => Math.min(max, Math.max(min, Math.round(Number(v)) || fallback));

/** PX de un monstruo por su VD ("1/4", "5"…). */
export const crXp = (cr) => XP_BY_CR[String(cr ?? "0").trim()] ?? 0;

/** VD como número, para ordenar: "1/4" → 0.25 */
export const crNumber = (cr) => {
    const [a, b] = String(cr ?? "0").split("/").map(Number);
    return b ? a / b : a || 0;
};

/** Umbrales de PX del grupo: { facil, media, dificil, mortal } */
export const partyThresholds = (level, size) => {
    const row = THRESHOLDS[clampInt(level, 1, 20, 1) - 1];
    const n = clampInt(size, 1, 10, 4);
    return { facil: row[0] * n, media: row[1] * n, dificil: row[2] * n, mortal: row[3] * n };
};

/** Multiplicador por número de monstruos; con menos de 3 aventureros sube un paso y con 6 o más baja uno. */
export const encounterMultiplier = (count, partySize) => {
    const c = Math.max(0, count);
    let i = c <= 1 ? 1 : c === 2 ? 2 : c <= 6 ? 3 : c <= 10 ? 4 : c <= 14 ? 5 : 6;
    if (partySize < 3) i += 1;
    else if (partySize >= 6) i -= 1;
    return c === 0 ? 0 : MULTIPLIERS[Math.min(MULTIPLIERS.length - 1, Math.max(0, i))];
};

/** Franja de PX ajustados que buscamos para una dificultad: [desde, hasta) */
export const targetRange = (difficulty, level, size) => {
    const t = partyThresholds(level, size);
    const steps = [t.facil, t.media, t.dificil, t.mortal, t.mortal * 1.5];
    const i = DIFFICULTY_INDEX[difficulty] ?? 1;
    return [steps[i], steps[i + 1]];
};

/**
 * Valora un encuentro. monsters: [{ challengeRating, count }]
 * → { xp, adjusted, count, difficulty: "trivial" | "facil" | "media" | "dificil" | "mortal", thresholds }
 */
export const rateEncounter = (monsters, level, size) => {
    const list = monsters.filter(m => m.count > 0);
    const count = list.reduce((n, m) => n + m.count, 0);
    const xp = list.reduce((sum, m) => sum + crXp(m.challengeRating) * m.count, 0);
    const adjusted = Math.round(xp * encounterMultiplier(count, clampInt(size, 1, 10, 4)));
    const thresholds = partyThresholds(level, size);
    const difficulty =
        adjusted >= thresholds.mortal  ? "mortal"  :
        adjusted >= thresholds.dificil ? "dificil" :
        adjusted >= thresholds.media   ? "media"   :
        adjusted >= thresholds.facil   ? "facil"   : "trivial";
    return { xp, adjusted, count, difficulty, thresholds };
};

export const DIFFICULTY_NAMES = { trivial: "Trivial", facil: "Fácil", media: "Media", dificil: "Difícil", mortal: "Mortal" };
