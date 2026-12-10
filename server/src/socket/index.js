import { randomUUID } from "node:crypto";
import { Server } from "socket.io";
import { isValidObjectId } from "mongoose";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import MapModel from "../models/Map.js";
import { obstacleCells } from "../shared/mapProps.js";
import Campaign from "../models/Campaign.js";
import Character from "../models/Character.js";
import SessionCombat from "../models/SessionCombat.js";
import Monster from "../models/Monster.js";
import { canAttack, characterAttacks, customAttack, logAttack, monsterAttacks, resolveAttack, settleAttack } from "./attacks.js";
import { buildEntries, canEditHp, canEndTurn, combatResults, ownsCharacter, resolveAccess, trackMovement } from "./combatRules.js";

// Datos de cada ficha que necesitan la sala y el combate
const TOKEN_POPULATE = [
    { path: "tokens.character", select: "name charClass level avatar mapSprite abilityScores hitPoints combatStats conditions" },
    { path: "tokens.monster",   select: "name challengeRating type speed hitPoints armorClass abilityScores image srdIndex" }
];

// La sala es una sesión de campaña. El mapa que se ve puede cambiar sin salir de ella.
// sessionId → { [socketId]: { userId, username, characterId, isDM } }
const roomRegistry = Object.create(null);
// sessionId → { campaignId, mapId }
const roomState = Object.create(null);
// sessionId → combatState
const combatRegistry = Object.create(null);

let io = null;

const watchRoom = (mapId) => `watch:${mapId}`;

const getRoom = (roomId) => {
    if (!roomRegistry[roomId]) roomRegistry[roomId] = Object.create(null);
    return roomRegistry[roomId];
};

const roomPresence = (roomId) =>
    Object.values(getRoom(roomId)).map(({ userId, username, characterId }) => ({
        userId, username, characterId
    }));

const emptyCombat = () => ({
    active:       false,
    round:        1,
    currentIndex: 0,
    entries:      [],  // ver buildEntries en combatRules.js
    attacks:      []   // registro de ataques, ver attacks.js
});

const getCombat = (roomId) => {
    if (!combatRegistry[roomId]) combatRegistry[roomId] = emptyCombat();
    return combatRegistry[roomId];
};

/** Recupera el combate guardado si el servidor no lo tiene en memoria. */
const restoreCombat = async (sessionId) => {
    if (combatRegistry[sessionId]) return;
    const saved = await SessionCombat.findOne({ session: sessionId }).lean();
    combatRegistry[sessionId] ??= saved?.state ?? emptyCombat();
};

// Las escrituras de una sala van en fila para que no se pisen entre sí
const pendingSaves = Object.create(null);
const saveCombat = (sessionId) => {
    const state = structuredClone(getCombat(sessionId));
    pendingSaves[sessionId] = (pendingSaves[sessionId] ?? Promise.resolve())
        .then(() => state.active
            ? SessionCombat.updateOne({ session: sessionId }, { $set: { state } }, { upsert: true })
            : SessionCombat.deleteOne({ session: sessionId }))
        .catch(err => console.error("[socket] no se pudo guardar el combate:", err.message));
};

/** Armas, hechizos o acciones que la ficha de un combatiente permite usar. */
const loadAttacks = async (combat, tokenId) => {
    const map = await MapModel.findById(combat.mapId, "tokens").lean();
    const token = map?.tokens.find(t => t.id === tokenId);
    if (token?.character) {
        const character = await Character.findById(token.character)
            .populate("inventory.baseObject")
            .populate("spellcasting.spellsKnown.spell")
            .lean();
        return characterAttacks(character);
    }
    return token?.monster ? monsterAttacks(await Monster.findById(token.monster, "actions").lean()) : [];
};

/** Vuelca HP y estados a las fichas de personaje y al mapa. */
const applyResults = async (combat) => {
    const { characters, tokens } = combatResults(combat.entries);
    await Promise.all([
        ...characters.map(c => Character.updateOne({ _id: c.id }, { $set: c.set })),
        ...tokens.map(t => MapModel.updateOne({ _id: combat.mapId, "tokens.id": t.tokenId }, { $set: { "tokens.$.hp": t.hp } }))
    ]);
};

const loadMap = (mapId) =>
    mapId ? MapModel.findById(mapId).populate(TOKEN_POPULATE).lean() : null;

/** Reenvía un mapa recién guardado a las salas que lo están mostrando. */
export const notifyMapChanged = async (mapId) => {
    if (!io) return;
    const rooms = Object.keys(roomState).filter(id => roomState[id].mapId === String(mapId));
    if (!rooms.length) return;
    const map = await loadMap(mapId);
    if (map) rooms.forEach(id => io.to(id).emit("mapSync", map));
};

export const initSocket = (httpServer) => {
    const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
        .split(",")
        .map(o => o.trim());

    io = new Server(httpServer, {
        cors: {
            origin: (origin, cb) => {
                if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
                cb(new Error(`Origen no permitido: ${origin}`));
            },
            methods:        ["GET", "POST", "OPTIONS"],
            allowedHeaders: ["Content-Type", "Authorization"],
            credentials:    true
        },
        path: "/socket.io/"
    });

    // ── Autenticación por token JWT en el handshake ──────────────────────────
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (!token) {
                console.log("[socket] Rechazado: sin token");
                return next(new Error("No autenticado"));
            }
            const payload = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(payload.sub).lean();
            if (!user) {
                console.log("[socket] Rechazado: usuario no encontrado");
                return next(new Error("Usuario no encontrado"));
            }
            socket.user = user;
            next();
        } catch (err) {
            console.log("[socket] Rechazado:", err.message);
            next(new Error("Token inválido"));
        }
    });

    io.on("connection", (socket) => {
        const user = socket.user;
        console.log(`[socket] Conectado: ${user.username} (${socket.id})`);

        // Todos los eventos pasan por aquí: un payload mal formado o un fallo de
        // base de datos nunca debe tumbar el proceso.
        const on = (event, handler) => {
            socket.on(event, async (payload) => {
                try {
                    await handler(payload ?? {});
                } catch (err) {
                    console.error(`[socket] ${event} error:`, err.message);
                    socket.emit("error", "No se pudo completar la acción");
                }
            });
        };

        // Miembro de la sala; undefined si este socket no ha entrado en ella.
        const memberOf = (sessionId) => roomRegistry[sessionId]?.[socket.id];

        const broadcastCombat = (sessionId) => {
            io.to(sessionId).emit("combat:state", getCombat(sessionId));
            saveCombat(sessionId);
        };

        const warnDM = (sessionId, message) => {
            for (const [socketId, member] of Object.entries(getRoom(sessionId))) {
                if (member.isDM) io.to(socketId).emit("warning", message);
            }
        };

        const leaveCurrentRoom = () => {
            const sessionId = socket.data.sessionId;
            if (!sessionId) return;
            socket.leave(sessionId);
            socket.data.sessionId = null;
            const room = getRoom(sessionId);
            delete room[socket.id];
            if (Object.keys(room).length === 0) {
                delete roomRegistry[sessionId];
                delete roomState[sessionId];
            } else {
                io.to(sessionId).emit("presence", roomPresence(sessionId));
            }
        };

        // ── joinRoom ─────────────────────────────────────────────────────────
        on("joinRoom", async ({ campaignId, sessionId, characterId }) => {
            if (!isValidObjectId(campaignId) || !isValidObjectId(sessionId)) {
                return socket.emit("error", "Sala no encontrada");
            }
            const campaign = await Campaign.findOne({ _id: campaignId, "sessions._id": sessionId }, "dm participants sessions")
                .populate({ path: "participants.character", select: "user" })
                .lean();
            if (!campaign) return socket.emit("error", "Sala no encontrada");

            const access = resolveAccess({ user, campaign, requestedCharacterId: characterId });
            if (!access) return socket.emit("error", "No participas en esta campaña");

            const session = campaign.sessions.find(s => s._id.toString() === sessionId);
            const map = await loadMap(session.activeMap);
            await restoreCombat(sessionId);

            leaveCurrentRoom();
            socket.join(sessionId);
            socket.data.sessionId = sessionId;
            getRoom(sessionId)[socket.id] = {
                userId:   user._id.toString(),
                username: user.username,
                ...access
            };
            roomState[sessionId] = { campaignId, mapId: map?._id.toString() ?? null };

            socket.emit("selfInfo", access);
            socket.emit("mapSync", map);
            socket.emit("combat:state", getCombat(sessionId));
            io.to(sessionId).emit("presence", roomPresence(sessionId));
        });

        // ── setMap: el DM cambia el mapa y todos saltan con él ───────────────
        on("setMap", async ({ sessionId, mapId }) => {
            if (!memberOf(sessionId)?.isDM || !isValidObjectId(mapId)) return;
            if (getCombat(sessionId).active) {
                return socket.emit("error", "Termina el combate antes de cambiar de mapa");
            }
            const map = await loadMap(mapId);
            if (!map || map.dm.toString() !== user._id.toString()) {
                return socket.emit("error", "Mapa no encontrado");
            }
            const { campaignId } = roomState[sessionId];
            await Campaign.updateOne(
                { _id: campaignId, "sessions._id": sessionId },
                { $set: { "sessions.$.activeMap": map._id } }
            );
            roomState[sessionId].mapId = map._id.toString();
            io.to(sessionId).emit("mapSync", map);
        });

        // ── watchMap: el editor sigue los movimientos de su propio mapa ──────
        on("watchMap", async ({ mapId }) => {
            if (!isValidObjectId(mapId)) return;
            if (await MapModel.exists({ _id: mapId, dm: user._id })) socket.join(watchRoom(mapId));
        });

        // ── tokenMoved ───────────────────────────────────────────────────────
        on("tokenMoved", async ({ sessionId, mapId, tokenId, x, y }) => {
            const me = memberOf(sessionId);
            if (!me || !Number.isFinite(x) || !Number.isFinite(y)) return;
            // Un movimiento que llega tarde, tras cambiar de mapa, se descarta
            if (roomState[sessionId].mapId !== mapId) return;

            const map = await MapModel.findById(mapId);
            const token = map?.tokens.find(t => t.id === tokenId);
            if (!token) return;
            if (!me.isDM && !ownsCharacter(me, token.character)) {
                return socket.emit("error", "No puedes mover ese token");
            }
            // Solo el DM puede dejar una ficha sobre un obstáculo; al resto se le devuelve
            if (!me.isDM && obstacleCells(map).has(`${x},${y}`)) {
                socket.emit("tokenMoved", { tokenId, x: token.x, y: token.y });
                return socket.emit("warning", "No puedes moverte a esa casilla: hay un obstáculo");
            }

            await MapModel.updateOne(
                { _id: mapId, "tokens.id": tokenId },
                { $set: { "tokens.$.x": x, "tokens.$.y": y } }
            );
            io.to([sessionId, watchRoom(mapId)]).emit("tokenMoved", { tokenId, x, y, movedBy: me.userId });

            const combat = getCombat(sessionId);
            if (!combat.active) return;
            const warning = trackMovement(combat, map, token, { x, y });
            broadcastCombat(sessionId);
            if (warning) warnDM(sessionId, warning);
        });

        // ── Combate ──────────────────────────────────────────────────────────
        // `allow` recibe (miembro, combate, combatiente) y decide el permiso.
        const onCombat = (event, allow, apply) => {
            on(event, async (payload) => {
                const me = memberOf(payload.sessionId);
                if (!me) return;
                const combat = getCombat(payload.sessionId);
                const entry = combat.entries.find(x => x.tokenId === payload.tokenId);
                if (!allow(me, combat, entry)) return socket.emit("error", "No tienes permiso para eso");
                if (await apply({ combat, entry, me, ...payload }) !== false) broadcastCombat(payload.sessionId);
            });
        };
        const dmOnly = (me) => me.isDM;

        // payload: { sessionId, entries: [{ tokenId, initiative? }] }
        onCombat("combat:start", dmOnly, async ({ combat, sessionId, entries }) => {
            const map = await loadMap(roomState[sessionId].mapId);
            if (!map) return false;
            Object.assign(combat, emptyCombat(), { active: true, mapId: map._id.toString(), entries: buildEntries(map.tokens, entries) });
        });

        onCombat("combat:end", dmOnly, async ({ combat }) => {
            if (!combat.active) return false;
            const finished = structuredClone(combat);
            await applyResults(finished);
            Object.assign(combat, emptyCombat(), { mapId: null });
            await notifyMapChanged(finished.mapId);
        });

        onCombat("combat:next", canEndTurn, ({ combat: c }) => {
            if (!c.active || !c.entries.length) return false;
            const cur = c.entries[c.currentIndex];
            if (cur) {
                cur.actions  = { action: false, bonus: false, reaction: false };
                cur.movement = { ...cur.movement, used: 0 };
            }
            c.currentIndex++;
            if (c.currentIndex >= c.entries.length) {
                c.currentIndex = 0;
                c.round++;
                c.entries.forEach(e => { e.actions.reaction = false; });
            }
        });

        onCombat("combat:prev", dmOnly, ({ combat }) => {
            if (!combat.active) return false;
            combat.currentIndex = Math.max(0, combat.currentIndex - 1);
        });

        onCombat("combat:initiative", dmOnly, ({ combat, entry, initiative }) => {
            if (!entry || !Number.isFinite(initiative)) return false;
            const current = combat.entries[combat.currentIndex];
            entry.initiative = initiative;
            combat.entries.sort((a, b) => b.initiative - a.initiative);
            combat.currentIndex = Math.max(0, combat.entries.indexOf(current));
        });

        onCombat("combat:hp", (me, _c, entry) => canEditHp(me, entry), ({ entry, me, current, max }) => {
            if (!entry || !Number.isFinite(current)) return false;
            if (me.isDM && Number.isFinite(max)) entry.hp.max = Math.max(0, max);
            entry.hp.current = Math.max(0, Math.min(entry.hp.max, current));
        });

        onCombat("combat:condition", dmOnly, ({ entry, condition, active }) => {
            if (!entry || typeof condition !== "string") return false;
            entry.conditions = entry.conditions.filter(x => x !== condition);
            if (active) entry.conditions.push(condition);
        });

        onCombat("combat:deathSave", dmOnly, ({ entry, type, value }) => {
            if (!entry || !["s", "f"].includes(type) || !Number.isFinite(value)) return false;
            entry.deathSaves[type] = Math.max(0, Math.min(3, value));
        });

        onCombat("combat:action", dmOnly, ({ entry, actionType, used }) => {
            if (!entry || !Object.hasOwn(entry.actions, actionType)) return false;
            entry.actions[actionType] = Boolean(used);
        });

        onCombat("combat:movement", dmOnly, ({ entry, used }) => {
            if (!entry || !Number.isFinite(used)) return false;
            entry.movement.used = Math.max(0, used);
        });

        // ── Ataques ──────────────────────────────────────────────────────────
        const mayAttack = (me, combat, entry) => canAttack(me, combat, entry);

        on("attack:options", async ({ sessionId, tokenId }) => {
            const me = memberOf(sessionId);
            if (!me) return;
            const combat = getCombat(sessionId);
            if (!canAttack(me, combat, combat.entries.find(e => e.tokenId === tokenId))) return;
            socket.emit("attack:options", { tokenId, attacks: await loadAttacks(combat, tokenId) });
        });

        onCombat("combat:attack", mayAttack, async ({ combat, entry, targetId, attackId, custom, roll }) => {
            const target = combat.entries.find(e => e.tokenId === targetId);
            if (!target || target === entry) {
                socket.emit("error", "Elige un objetivo");
                return false;
            }
            const attack = attackId
                ? (await loadAttacks(combat, entry.tokenId)).find(a => a.id === attackId)
                : customAttack(custom);
            const result = attack && resolveAttack(attack, target.ac, roll);
            if (!result) {
                socket.emit("error", "Ataque o tirada no válidos (daño como 1d8+3)");
                return false;
            }
            logAttack(combat, {
                id: randomUUID(), round: combat.round,
                attackerName: entry.name, targetId, targetName: target.name,
                ...result
            });
        });

        onCombat("combat:resolve", dmOnly, ({ combat, attackId, apply, damage }) =>
            settleAttack(combat, attackId, Boolean(apply), damage));

        // ── disconnect ───────────────────────────────────────────────────────
        socket.on("disconnect", leaveCurrentRoom);
    });

    return io;
};
