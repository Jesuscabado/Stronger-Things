/**
 * Sugerencia de monstruos para un combate: el DM describe el lugar y el tono, y
 * Claude elige del bestiario que ve ese DM (SRD público + sus monstruos propios).
 * Solo se devuelven monstruos que existen en la base de datos.
 */
import Monster from "../models/Monster.js";
import Campaign from "../models/Campaign.js";
import { ensureClient } from "./anthropicClient.js";
import { buildEncounter, TONES } from "../shared/encounterBuilder.js";
import { crXp, encounterMultiplier, targetRange } from "../shared/encounterMath.js";
import { ENVIRONMENTS, environmentsOf } from "../shared/monsterEnvironments.js";

const MAX_DESCRIPTION = 1500;
const MAX_SUGGESTIONS = 8;
const DIFFICULTIES = {
    facil:   "fácil (apenas desgasta al grupo)",
    media:   "media (gasta recursos, sin riesgo serio)",
    dificil: "difícil (algún personaje puede caer)",
    mortal:  "mortal (riesgo real de muerte)"
};

const httpError = (status, message) => Object.assign(new Error(message), { status });

// "1/4" → 0.25, "5" → 5
const crValue = (cr) => {
    const [a, b] = String(cr ?? "0").split("/").map(Number);
    return b ? a / b : a || 0;
};

const SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: ["encounterName", "summary", "suggestions"],
    properties: {
        encounterName: { type: "string", description: "Nombre corto y evocador del encuentro, en español" },
        summary: { type: "string", description: "2-3 frases: cómo se juega el encuentro recomendado" },
        suggestions: {
            type: "array",
            items: {
                type: "object",
                additionalProperties: false,
                required: ["n", "inEncounter", "count", "role", "reason"],
                properties: {
                    n:      { type: "integer", description: "El número del monstruo en el catálogo" },
                    inEncounter: { type: "boolean", description: "true si forma parte del encuentro recomendado; false si es una alternativa" },
                    count:  { type: "integer", description: "Cuántos de este monstruo: en el encuentro recomendado, o si se usara como alternativa" },
                    role:   { type: "string", description: "Papel en el combate: jefe, esbirros, apoyo, emboscada…" },
                    reason: { type: "string", description: "Una frase: por qué encaja con la descripción" }
                }
            }
        }
    }
};

/** Nivel medio y número de aventureros de la campaña, para proponerlos por defecto. */
export const partyOf = (campaign) => {
    const levels = (campaign.participants ?? [])
        .map(p => p.character?.level)
        .filter(l => Number.isFinite(l));
    return {
        size:  campaign.participants?.length || 4,
        level: levels.length ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) : 1
    };
};

/**
 * mode "rules": sin IA, por entorno, tono y PX (encounterBuilder).
 * mode "ai":    Claude elige a partir de la descripción (y del entorno y tono, si los hay).
 */
export const suggestMonsters = async (campaignId, input, dmId) => {
    const mode = input?.mode === "ai" ? "ai" : "rules";
    const description = String(input?.description ?? "").trim();
    if (mode === "ai" && !description) throw httpError(400, "Describe el lugar y los enemigos que buscas");
    if (description.length > MAX_DESCRIPTION) throw httpError(400, `La descripción admite hasta ${MAX_DESCRIPTION} caracteres`);
    const environment = ENVIRONMENTS.some(e => e.id === input?.environment) ? input.environment : "";
    const tone = TONES.some(t => t.id === input?.tone) ? input.tone : "cualquiera";

    const campaign = await Campaign.findById(campaignId)
        .populate({ path: "participants.character", select: "level" }).lean();
    if (!campaign) throw httpError(404, "Campaña no encontrada");
    if (!campaign.dm.equals(dmId)) throw httpError(403, "Acceso denegado");

    const party = partyOf(campaign);
    const level = Math.min(20, Math.max(1, Math.round(Number(input?.partyLevel) || party.level)));
    const size  = Math.min(10, Math.max(1, Math.round(Number(input?.partySize) || party.size)));
    const difficulty = DIFFICULTIES[input?.difficulty] ? input.difficulty : "media";

    const monsters = await Monster.find(
        { $or: [{ user: dmId }, { isPublic: true }] },
        "name srdIndex type subtype size alignment challengeRating environments image"
    ).lean();
    if (!monsters.length) throw httpError(404, "No hay monstruos en el bestiario");

    if (mode === "rules") {
        const result = buildEncounter(monsters, { environment, tone, level, size, difficulty, seed: Number(input?.seed) || 1 });
        if (!result) throw httpError(404, "No hay monstruos de tu bestiario para ese entorno y tono a esa dificultad; prueba con otros filtros");
        return { ...result, mode, party: { level, size, difficulty } };
    }

    // Catálogo compacto, ordenado por VD: nº | nombre | nombre SRD | tipo | VD | tamaño | alineamiento.
    // Números cortos en vez de ObjectId: la IA los copia sin errores
    const ordered = [...monsters].sort((a, b) => crValue(a.challengeRating) - crValue(b.challengeRating));
    const catalog = ordered
        .map((m, i) => [
            i + 1, m.name, m.srdIndex ?? "propio",
            m.subtype ? `${m.type} (${m.subtype})` : m.type,
            `VD ${m.challengeRating}`, `${crXp(m.challengeRating)} PX`, m.size, m.alignment,
            environmentsOf(m).join(",") || "-"
        ].join(" | "))
        .join("\n");

    const range = targetRange(difficulty, level, size);
    const multiplierTable = [["1", 1], ["2", 2], ["3-6", 3], ["7-10", 7], ["11-14", 11], ["15+", 15]]
        .map(([label, n]) => `${label}: ×${encounterMultiplier(n, size)}`).join(", ");

    const response = await ensureClient().beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 4096,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: {
            effort: "low",
            format: { type: "json_schema", schema: SCHEMA }
        },
        system:
`Eres un asistente para directores de juego de D&D 5e. Propones monstruos para un combate
eligiendo SOLO del catálogo que te dan, por su número. Responde en español.`,
        messages: [{
            role: "user",
            content:
`CATÁLOGO (nº | nombre | nombre SRD | tipo | VD | PX | tamaño | alineamiento | entornos):
${catalog}

GRUPO: ${size} aventureros de nivel ${level}.
DIFICULTAD BUSCADA: ${DIFFICULTIES[difficulty]}: entre ${range[0]} y ${range[1] - 1} PX ajustados.
PX ajustados = suma de PX de los monstruos × multiplicador por número de monstruos
(${multiplierTable}).${environment ? `\nENTORNO: ${ENVIRONMENTS.find(e => e.id === environment).name} (da preferencia a monstruos de ese entorno).` : ""}${tone !== "cualquiera" ? `\nTONO: ${TONES.find(t => t.id === tone).name}.` : ""}

DESCRIPCIÓN DEL DM:
${description}

Propón entre 3 y ${MAX_SUGGESTIONS} monstruos que encajen con el lugar y el tono:
- Marca con inEncounter=true los que forman UN encuentro recomendado; con su count, sus PX
  ajustados TIENEN que caer en la franja de la dificultad buscada.
- El resto son alternativas (inEncounter=false), con el count que tendrían si sustituyeran a otros.
Ordénalos de más a menos adecuado, primero los del encuentro recomendado.`
        }]
    });

    if (response.stop_reason === "refusal") throw httpError(502, "La IA no ha podido proponer monstruos para esa descripción");
    const text = response.content.find(b => b.type === "text")?.text ?? "";
    let parsed;
    try {
        parsed = JSON.parse(text);
    } catch {
        console.error("[suggestMonsters] respuesta no válida. stop_reason:", response.stop_reason);
        throw httpError(502, "La IA devolvió una respuesta que no se pudo leer; inténtalo de nuevo");
    }

    const seen = new Set();
    const suggestions = [];
    for (const s of parsed.suggestions ?? []) {
        const monster = ordered[Number(s.n) - 1];
        if (!monster || seen.has(monster)) {                 // números fuera del catálogo o repetidos
            console.warn("[suggestMonsters] descartado:", s.n);
            continue;
        }
        seen.add(monster);
        suggestions.push({
            monster: {
                _id: monster._id, name: monster.name, type: monster.type,
                size: monster.size, challengeRating: monster.challengeRating,
                srdIndex: monster.srdIndex, image: monster.image
            },
            inEncounter: s.inEncounter === true,
            count:  Math.min(20, Math.max(1, Math.round(Number(s.count) || 1))),
            role:   String(s.role ?? "").slice(0, 80),
            reason: String(s.reason ?? "").slice(0, 300)
        });
        if (suggestions.length === MAX_SUGGESTIONS) break;
    }
    // Si la IA no marcó ninguno, el más adecuado forma el encuentro
    if (suggestions.length && !suggestions.some(s => s.inEncounter)) suggestions[0].inEncounter = true;
    if (!suggestions.length) throw httpError(502, "La IA no encontró monstruos del bestiario que encajen; prueba a describirlo de otra forma");

    return {
        mode,
        encounterName: String(parsed.encounterName ?? "Encuentro sugerido").slice(0, 100),
        summary:       String(parsed.summary ?? "").slice(0, 600),
        party:         { level, size, difficulty },
        suggestions
    };
};
