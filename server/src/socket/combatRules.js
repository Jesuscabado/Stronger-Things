/**
 * Reglas puras de la sala en vivo: estadísticas de las fichas y permisos.
 * Sin base de datos ni sockets, para poder probarlas aisladas.
 */

import { blockedCells } from "../shared/mapProps.js";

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

const startingSaves = (character, hp) => {
    const saves = character?.combatStats?.deathSaves;
    return hp.current > 0 ? { s: 0, f: 0 } : { s: saves?.successes ?? 0, f: saves?.failures ?? 0 };
};

/**
 * Al terminar un combate: qué hay que escribir en las fichas de personaje y en
 * las fichas del mapa (monstruos y PNJ conservan su daño).
 */
export const combatResults = (entries) => {
    const characters = [];
    const tokens = [];
    for (const e of entries) {
        if (e.characterId) {
            const up = e.hp.current > 0;
            characters.push({
                id: e.characterId,
                set: {
                    "hitPoints.current":                e.hp.current,
                    conditions:                         e.conditions,
                    "combatStats.deathSaves.successes": up ? 0 : e.deathSaves.s,
                    "combatStats.deathSaves.failures":  up ? 0 : e.deathSaves.f
                }
            });
        } else if (e.hp.max > 0) {
            tokens.push({ tokenId: e.tokenId, hp: { current: e.hp.current, max: e.hp.max } });
        }
    }
    return { characters, tokens };
};

/**
 * Casillas del camino más corto (en cruz) entre dos celdas rodeando muros y
 * obstáculos (Set "x,y"). El destino cuenta aunque esté ocupado por uno.
 * Devuelve null si no hay camino.
 */
export const pathSteps = (from, to, walls, cols, rows, obstacles = new Set()) => {
    const edge = (a, b) => [a, b].sort().join("-");
    const blocked = new Set(walls.map(w => edge(w.from.join(","), w.to.join(","))));
    // Lado compartido entre dos celdas vecinas
    const side = (x, y, dx, dy) => dx
        ? edge(`${x + (dx > 0)},${y}`, `${x + (dx > 0)},${y + 1}`)
        : edge(`${x},${y + (dy > 0)}`, `${x + 1},${y + (dy > 0)}`);

    const target = `${to.x},${to.y}`;
    const seen = new Set([`${from.x},${from.y}`]);
    let frontier = [[from.x, from.y]];
    for (let steps = 0; frontier.length; steps++) {
        const next = [];
        for (const [x, y] of frontier) {
            if (`${x},${y}` === target) return steps;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = x + dx, ny = y + dy;
                const key = `${nx},${ny}`;
                if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(key)) continue;
                if (blocked.has(side(x, y, dx, dy))) continue;
                if (obstacles.has(key) && key !== target) continue;
                seen.add(key);
                next.push([nx, ny]);
            }
        }
        frontier = next;
    }
    return null;
};

/**
 * Anota el movimiento del combatiente en turno. Nunca lo impide: devuelve el
 * aviso para el DM, o null si todo está en regla.
 */
export const trackMovement = (combat, map, token, to) => {
    const entry = combat.active ? combat.entries[combat.currentIndex] : null;
    if (!entry || entry.tokenId !== token.id) return null;

    const walled = pathSteps(token, to, map.walls ?? [], map.grid.cols, map.grid.rows, blockedCells(map.props));
    const steps  = walled ?? Math.abs(to.x - token.x) + Math.abs(to.y - token.y);
    entry.movement.used += steps * 5;

    if (walled === null) return `${entry.name} ha atravesado un muro o un obstáculo`;
    if (entry.movement.used > entry.movement.max) {
        return `${entry.name} se ha excedido: ${entry.movement.used} de ${entry.movement.max} ft`;
    }
    return null;
};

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
            conditions:  [...(token.character?.conditions ?? [])],
            deathSaves:  startingSaves(token.character, stats.hp),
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
 * Decide quién puede entrar en la sala de una sesión.
 * `campaign`: con participants.character.user populado.
 * Devuelve null si no tiene acceso.
 */
export const resolveAccess = ({ user, campaign, requestedCharacterId }) => {
    const userId = user._id.toString();
    if (campaign.dm.toString() === userId) return { isDM: true, characterId: null };

    const allowed = user.role === "admin" || (user.features ?? []).includes("campaigns");
    if (!allowed) return null;

    const mine = (campaign.participants ?? [])
        .filter(p => p.character?.user?.toString() === userId)
        .map(p => idOf(p.character));
    if (!mine.length) return null;

    return {
        isDM: false,
        characterId: mine.includes(requestedCharacterId) ? requestedCharacterId : mine[0]
    };
};
