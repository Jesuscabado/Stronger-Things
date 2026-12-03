import { Server } from "socket.io";
import { isValidObjectId } from "mongoose";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import MapModel from "../models/Map.js";
import Campaign from "../models/Campaign.js";
import { buildEntries, canEditHp, canEndTurn, ownsCharacter, resolveAccess } from "./combatRules.js";

// Datos de cada ficha que necesitan la sala y el combate
const TOKEN_POPULATE = [
    { path: "tokens.character", select: "name charClass level avatar abilityScores hitPoints combatStats" },
    { path: "tokens.monster",   select: "name challengeRating type speed hitPoints armorClass abilityScores image" }
];

// mapId → { [socketId]: { userId, username, characterId, isDM } }
const roomRegistry = Object.create(null);

// mapId → combatState
const combatRegistry = Object.create(null);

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
    entries:      []   // ver buildEntries en combatRules.js
});

const getCombat = (mapId) => {
    if (!combatRegistry[mapId]) combatRegistry[mapId] = emptyCombat();
    return combatRegistry[mapId];
};

export const initSocket = (httpServer) => {
    const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
        .split(",")
        .map(o => o.trim());

    const io = new Server(httpServer, {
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
        const memberOf = (mapId) => roomRegistry[mapId]?.[socket.id];

        const broadcastCombat = (mapId) => {
            io.to(mapId).emit("combat:state", getCombat(mapId));
        };

        const leaveCurrentRoom = () => {
            const mapId = socket.data.mapId;
            if (!mapId) return;
            socket.leave(mapId);
            socket.data.mapId = null;
            const room = getRoom(mapId);
            delete room[socket.id];
            if (Object.keys(room).length === 0) {
                delete roomRegistry[mapId];
            } else {
                io.to(mapId).emit("presence", roomPresence(mapId));
            }
        };

        // ── joinRoom ─────────────────────────────────────────────────────────
        on("joinRoom", async ({ mapId, campaignId, characterId }) => {
            if (!isValidObjectId(mapId)) return socket.emit("error", "Mapa no encontrado");
            const map = await MapModel.findById(mapId).populate(TOKEN_POPULATE).lean();
            if (!map) return socket.emit("error", "Mapa no encontrado");

            const filter = { dm: map.dm };
            if (isValidObjectId(campaignId)) filter._id = campaignId;
            const campaigns = await Campaign.find(filter, "participants")
                .populate({ path: "participants.character", select: "user" })
                .lean();

            const access = resolveAccess({ user, mapDmId: map.dm, campaigns, requestedCharacterId: characterId });
            if (!access) return socket.emit("error", "No participas en la campaña de este mapa");

            leaveCurrentRoom();
            socket.join(mapId);
            socket.data.mapId = mapId;
            getRoom(mapId)[socket.id] = {
                userId:   user._id.toString(),
                username: user.username,
                ...access
            };

            socket.emit("mapSync", map);
            socket.emit("selfInfo", access);
            socket.emit("combat:state", getCombat(mapId));
            io.to(mapId).emit("presence", roomPresence(mapId));
        });

        // ── tokenMoved ───────────────────────────────────────────────────────
        on("tokenMoved", async ({ mapId, tokenId, x, y }) => {
            const me = memberOf(mapId);
            if (!me || !Number.isFinite(x) || !Number.isFinite(y)) return;

            const map = await MapModel.findById(mapId);
            const token = map?.tokens.find(t => t.id === tokenId);
            if (!token) return;
            if (!me.isDM && !ownsCharacter(me, token.character)) {
                return socket.emit("error", "No puedes mover ese token");
            }

            await MapModel.updateOne(
                { _id: mapId, "tokens.id": tokenId },
                { $set: { "tokens.$.x": x, "tokens.$.y": y } }
            );
            io.to(mapId).emit("tokenMoved", { tokenId, x, y, movedBy: me.userId });
        });

        // ── dmUpdate ─────────────────────────────────────────────────────────
        on("dmUpdate", async ({ mapId, patch }) => {
            if (!memberOf(mapId)?.isDM) return;
            const update = {};
            for (const key of ["terrain", "tokens", "walls"]) {
                if (Array.isArray(patch?.[key])) update[key] = patch[key];
            }
            if (!Object.keys(update).length) return;
            await MapModel.updateOne({ _id: mapId }, { $set: update }, { runValidators: true });
            socket.to(mapId).emit("dmUpdate", update);
        });

        // ── Combate ──────────────────────────────────────────────────────────
        // `allow` recibe (miembro, combate, combatiente) y decide el permiso.
        const onCombat = (event, allow, apply) => {
            on(event, async (payload) => {
                const me = memberOf(payload.mapId);
                if (!me) return;
                const combat = getCombat(payload.mapId);
                const entry = combat.entries.find(x => x.tokenId === payload.tokenId);
                if (!allow(me, combat, entry)) return socket.emit("error", "No tienes permiso para eso");
                if (await apply({ combat, entry, me, ...payload }) !== false) broadcastCombat(payload.mapId);
            });
        };
        const dmOnly = (me) => me.isDM;

        // payload: { mapId, entries: [{ tokenId, initiative? }] }
        onCombat("combat:start", dmOnly, async ({ combat, mapId, entries }) => {
            const map = await MapModel.findById(mapId).populate(TOKEN_POPULATE).lean();
            if (!map) return false;
            Object.assign(combat, emptyCombat(), { active: true, entries: buildEntries(map.tokens, entries) });
        });

        onCombat("combat:end", dmOnly, ({ combat }) => {
            Object.assign(combat, emptyCombat());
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

        // ── disconnect ───────────────────────────────────────────────────────
        socket.on("disconnect", leaveCurrentRoom);
    });

    return io;
};
