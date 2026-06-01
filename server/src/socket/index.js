import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import MapModel from "../models/Map.js";
import Campaign from "../models/Campaign.js";

// mapId → { [socketId]: { userId, username, characterId, isDM } }
// Nombre distinto de Map (modelo Mongoose) y del Map nativo de JS.
const roomRegistry = Object.create(null);

const getRoom = (roomId) => {
    if (!roomRegistry[roomId]) roomRegistry[roomId] = Object.create(null);
    return roomRegistry[roomId];
};

const roomPresence = (roomId) =>
    Object.values(getRoom(roomId)).map(({ userId, username, characterId }) => ({
        userId, username, characterId
    }));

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
                // Informa al cliente qué personaje controla (para habilitar el drag)
                socket.emit("selfInfo", { characterId: resolvedCharId, isDM });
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
