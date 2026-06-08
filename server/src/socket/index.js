import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import MapModel from "../models/Map.js";
import Campaign from "../models/Campaign.js";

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
    entries:      []   // { tokenId, name, initiative, hp:{current,max}, conditions:[], deathSaves:{s:0,f:0}, actions:{action:false,bonus:false,reaction:false}, movement:{used:0,max:30} }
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

        // ── joinRoom ─────────────────────────────────────────────────────────
        socket.on("joinRoom", async ({ mapId, campaignId, characterId } = {}) => {
            console.log(`[socket] joinRoom: user=${user.username} mapId=${mapId} campaignId=${campaignId}`);
            try {
                const map = await MapModel.findById(mapId)
                    .populate({
                        path:   "tokens.character",
                        select: "name charClass level avatar abilityScores hitPoints armorClass speed"
                    })
                    .populate({
                        path:   "tokens.monster",
                        select: "name challengeRating type speed hitPoints armorClass"
                    })
                    .lean();
                if (!map) {
                    console.log(`[socket] mapa ${mapId} no encontrado`);
                    return socket.emit("error", "Mapa no encontrado");
                }

                const isDM = map.dm.toString() === user._id.toString();

                // Resolver personaje automáticamente desde la campaña
                let resolvedCharId = characterId || null;
                if (!isDM && campaignId) {
                    const campaign = await Campaign.findById(campaignId)
                        .populate({ path: "participants.character", select: "user" })
                        .lean();
                    if (campaign) {
                        const myPart = campaign.participants?.find(p =>
                            p.character?.user?.toString() === user._id.toString()
                        );
                        if (myPart?.character) resolvedCharId = myPart.character._id.toString();
                    }
                }

                socket.join(mapId);

                getRoom(mapId)[socket.id] = {
                    userId:      user._id.toString(),
                    username:    user.username,
                    characterId: resolvedCharId,
                    isDM
                };

                socket.emit("mapSync", map);
                socket.emit("selfInfo", { characterId: resolvedCharId, isDM });
                // Envía el estado de combate actual si hay uno activo
                socket.emit("combat:state", getCombat(mapId));
                io.to(mapId).emit("presence", roomPresence(mapId));
                socket.data.mapId = mapId;
                console.log(`[socket] joinRoom OK: ${user.username} isDM=${isDM} charId=${resolvedCharId}`);
            } catch (err) {
                console.error("[socket] joinRoom error:", err.message);
                socket.emit("error", err.message);
            }
        });

        // ── tokenMoved ───────────────────────────────────────────────────────
        socket.on("tokenMoved", async ({ mapId, tokenId, x, y } = {}) => {
            try {
                const map = await MapModel.findById(mapId);
                if (!map) return;

                const isDM = map.dm.toString() === user._id.toString();
                const token = map.tokens.find(t => t.id === tokenId);
                if (!token) return;

                if (!isDM) {
                    const me = getRoom(mapId)[socket.id];
                    const ownsToken = token.character &&
                        me?.characterId &&
                        token.character.toString() === me.characterId;
                    if (!ownsToken) return socket.emit("error", "No puedes mover ese token");
                }

                await MapModel.updateOne(
                    { _id: mapId, "tokens.id": tokenId },
                    { $set: { "tokens.$.x": x, "tokens.$.y": y } }
                );

                io.to(mapId).emit("tokenMoved", { tokenId, x, y, movedBy: user._id.toString() });
            } catch (err) {
                socket.emit("error", err.message);
            }
        });

        // ── dmUpdate ─────────────────────────────────────────────────────────
        socket.on("dmUpdate", async ({ mapId, patch } = {}) => {
            try {
                const map = await MapModel.findById(mapId);
                if (!map) return;

                const isDM = map.dm.toString() === user._id.toString();
                if (!isDM && user.role !== "admin") return;

                const update = {};
                if (patch.terrain !== undefined) update.terrain = patch.terrain;
                if (patch.tokens  !== undefined) update.tokens  = patch.tokens;
                if (patch.walls   !== undefined) update.walls   = patch.walls;

                await MapModel.updateOne({ _id: mapId }, { $set: update });
                socket.to(mapId).emit("dmUpdate", patch);
            } catch (err) {
                socket.emit("error", err.message);
            }
        });

        // ── Helpers de combate ───────────────────────────────────────────────
        const isDMOf = async (mapId) => {
            const map = await MapModel.findById(mapId).select("dm").lean();
            return map?.dm?.toString() === user._id.toString();
        };

        const broadcastCombat = (mapId) => {
            io.to(mapId).emit("combat:state", getCombat(mapId));
        };

        // ── combat:start ─────────────────────────────────────────────────────
        // payload: { mapId, entries: [{tokenId,name,initiative,hp,movement}] }
        socket.on("combat:start", async ({ mapId, entries = [] } = {}) => {
            if (!await isDMOf(mapId)) return;
            const combat = getCombat(mapId);
            combat.active       = true;
            combat.round        = 1;
            combat.currentIndex = 0;
            combat.entries      = entries
                .sort((a, b) => b.initiative - a.initiative)
                .map(e => ({
                    tokenId:    e.tokenId,
                    name:       e.name,
                    initiative: e.initiative,
                    hp:         e.hp ?? { current: 0, max: 0 },
                    conditions: [],
                    deathSaves: { s: 0, f: 0 },
                    actions:    { action: false, bonus: false, reaction: false },
                    movement:   { used: 0, max: e.movement ?? 30 }
                }));
            broadcastCombat(mapId);
        });

        // ── combat:end ───────────────────────────────────────────────────────
        socket.on("combat:end", async ({ mapId } = {}) => {
            if (!await isDMOf(mapId)) return;
            combatRegistry[mapId] = emptyCombat();
            broadcastCombat(mapId);
        });

        // ── combat:next ──────────────────────────────────────────────────────
        socket.on("combat:next", async ({ mapId } = {}) => {
            if (!await isDMOf(mapId)) return;
            const c = getCombat(mapId);
            if (!c.active || !c.entries.length) return;
            // Resetea acciones del turno actual
            const cur = c.entries[c.currentIndex];
            if (cur) {
                cur.actions  = { action: false, bonus: false, reaction: false };
                cur.movement = { ...cur.movement, used: 0 };
            }
            c.currentIndex++;
            if (c.currentIndex >= c.entries.length) {
                c.currentIndex = 0;
                c.round++;
                // Resetea reacciones de todos al inicio de ronda
                c.entries.forEach(e => { e.actions.reaction = false; });
            }
            broadcastCombat(mapId);
        });

        // ── combat:prev ──────────────────────────────────────────────────────
        socket.on("combat:prev", async ({ mapId } = {}) => {
            if (!await isDMOf(mapId)) return;
            const c = getCombat(mapId);
            if (!c.active) return;
            c.currentIndex = Math.max(0, c.currentIndex - 1);
            broadcastCombat(mapId);
        });

        // ── combat:initiative ────────────────────────────────────────────────
        // payload: { mapId, tokenId, initiative }
        socket.on("combat:initiative", async ({ mapId, tokenId, initiative } = {}) => {
            if (!await isDMOf(mapId)) return;
            const c = getCombat(mapId);
            const e = c.entries.find(x => x.tokenId === tokenId);
            if (e) {
                e.initiative = initiative;
                c.entries.sort((a, b) => b.initiative - a.initiative);
            }
            broadcastCombat(mapId);
        });

        // ── combat:hp ────────────────────────────────────────────────────────
        // payload: { mapId, tokenId, current, max? }
        socket.on("combat:hp", async ({ mapId, tokenId, current, max } = {}) => {
            const c = getCombat(mapId);
            const e = c.entries.find(x => x.tokenId === tokenId);
            if (!e) return;
            e.hp.current = current;
            if (max !== undefined) e.hp.max = max;
            broadcastCombat(mapId);
        });

        // ── combat:condition ─────────────────────────────────────────────────
        // payload: { mapId, tokenId, condition, active }
        socket.on("combat:condition", async ({ mapId, tokenId, condition, active } = {}) => {
            if (!await isDMOf(mapId)) return;
            const c = getCombat(mapId);
            const e = c.entries.find(x => x.tokenId === tokenId);
            if (!e) return;
            if (active) {
                if (!e.conditions.includes(condition)) e.conditions.push(condition);
            } else {
                e.conditions = e.conditions.filter(x => x !== condition);
            }
            broadcastCombat(mapId);
        });

        // ── combat:deathSave ─────────────────────────────────────────────────
        // payload: { mapId, tokenId, type: "s"|"f", value: 0-3 }
        socket.on("combat:deathSave", async ({ mapId, tokenId, type, value } = {}) => {
            const c = getCombat(mapId);
            const e = c.entries.find(x => x.tokenId === tokenId);
            if (!e) return;
            e.deathSaves[type] = Math.max(0, Math.min(3, value));
            broadcastCombat(mapId);
        });

        // ── combat:action ────────────────────────────────────────────────────
        // payload: { mapId, tokenId, actionType: "action"|"bonus"|"reaction", used }
        socket.on("combat:action", ({ mapId, tokenId, actionType, used } = {}) => {
            const c = getCombat(mapId);
            const e = c.entries.find(x => x.tokenId === tokenId);
            if (!e) return;
            e.actions[actionType] = used;
            broadcastCombat(mapId);
        });

        // ── combat:movement ──────────────────────────────────────────────────
        // payload: { mapId, tokenId, used }
        socket.on("combat:movement", ({ mapId, tokenId, used } = {}) => {
            const c = getCombat(mapId);
            const e = c.entries.find(x => x.tokenId === tokenId);
            if (!e) return;
            e.movement.used = Math.max(0, used);
            broadcastCombat(mapId);
        });

        // ── disconnect ───────────────────────────────────────────────────────
        socket.on("disconnect", () => {
            const mapId = socket.data.mapId;
            if (!mapId) return;
            const room = getRoom(mapId);
            delete room[socket.id];
            if (Object.keys(room).length === 0) {
                delete roomRegistry[mapId];
            } else {
                io.to(mapId).emit("presence", roomPresence(mapId));
            }
        });
    });

    return io;
};
