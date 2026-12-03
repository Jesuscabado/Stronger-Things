/**
 * Reglas puras de la sala en vivo: estadísticas de las fichas y permisos.
 * Sin base de datos ni sockets, para poder probarlas aisladas.
 */

const DEFAULT_SPEED = 30;

const idOf = (ref) => (ref?._id ?? ref)?.toString() ?? null;

/** "walk 30 ft", "30 ft", "vuelo 60 ft"… → pies de la velocidad a pie. */
export const parseSpeedFeet = (speed) => {
    const list = (Array.isArray(speed) ? speed : [speed]).filter(v => v !== undefined && v !== null).map(String);
    const walk = list.find(s => /^\s*(walk|caminar|andar|\d)/i.test(s)) ?? list[0];
    const match = walk?.match(/\d+/);
    return match ? Number(match[0]) : DEFAULT_SPEED;
};

/** Estadísticas de combate de una ficha con character/monster ya populados. */
export const tokenStats = (token) => {
    const character = token.character?.name ? token.character : null;
    const monster   = token.monster?.name ? token.monster : null;

    let hp = { current: 0, max: 0 };
    if (character?.hitPoints) {
        hp = { current: character.hitPoints.current, max: character.hitPoints.max };
    } else if (Number.isFinite(token.hp?.max)) {
        hp = { current: token.hp.current ?? token.hp.max, max: token.hp.max };
    } else if (monster?.hitPoints?.average) {
        const average = monster.hitPoints.average;
        hp = { current: token.hp?.current ?? average, max: average };
    }

    return {
        hp,
        ac:        character?.combatStats?.armorClass ?? monster?.armorClass ?? null,
        speed:     character ? (character.combatStats?.speed ?? DEFAULT_SPEED) : parseSpeedFeet(monster?.speed),
        dexterity: (character ?? monster)?.abilityScores?.dexterity ?? 10
    };
};

const rollInitiative = (dexterity, random) =>
    Math.floor(random() * 20) + 1 + Math.floor((dexterity - 10) / 2);

/**
 * Construye los combatientes a partir de las fichas guardadas. Del cliente solo
 * se acepta qué fichas participan y su iniciativa.
 */
export const buildEntries = (tokens, requested, random = Math.random) => {
    const byId = new Map(tokens.map(t => [t.id, t]));
    const seen = new Set();
    const entries = [];

    for (const item of Array.isArray(requested) ? requested : []) {
        const token = byId.get(item?.tokenId);
        if (!token || token.kind === "object" || seen.has(token.id)) continue;
        seen.add(token.id);

        const stats = tokenStats(token);
        const initiative = Number.isFinite(item.initiative)
            ? item.initiative
            : rollInitiative(stats.dexterity, random);

        entries.push({
            tokenId:     token.id,
            characterId: idOf(token.character),
            name:        token.name,
            initiative,
            ac:          stats.ac,
            hp:          stats.hp,
            conditions:  [],
            deathSaves:  { s: 0, f: 0 },
            actions:     { action: false, bonus: false, reaction: false },
            movement:    { used: 0, max: stats.speed }
        });
    }

    return entries.sort((a, b) => b.initiative - a.initiative);
};

/** ¿Es este combatiente (o ficha) el personaje del miembro de la sala? */
export const ownsCharacter = (member, ref) =>
    Boolean(member?.characterId) && idOf(ref) === member.characterId;

export const canEditHp = (member, entry) =>
    Boolean(member?.isDM) || ownsCharacter(member, entry?.characterId);

export const canEndTurn = (member, combat) =>
    Boolean(member?.isDM) ||
    (combat.active && ownsCharacter(member, combat.entries[combat.currentIndex]?.characterId));

/**
 * Decide quién puede entrar en la sala de un mapa.
 * `campaigns`: campañas del DM del mapa, con participants.character.user populado.
 * Devuelve null si no tiene acceso.
 */
export const resolveAccess = ({ user, mapDmId, campaigns, requestedCharacterId }) => {
    const userId = user._id.toString();
    if (mapDmId.toString() === userId) return { isDM: true, characterId: null };

    const allowed = user.role === "admin" || (user.features ?? []).includes("campaigns");
    if (!allowed) return null;

    const mine = campaigns
        .flatMap(c => c.participants ?? [])
        .filter(p => p.character?.user?.toString() === userId)
        .map(p => idOf(p.character));
    if (!mine.length) return null;

    return {
        isDM: false,
        characterId: mine.includes(requestedCharacterId) ? requestedCharacterId : mine[0]
    };
};
