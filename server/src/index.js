import "./config/loadEnv.js";

import { createServer } from "http";
import express from "express";
import cors from "cors";
import { initSocket } from "./socket/index.js";

import { connectMongo } from "./config/db.js";

import baseObjectRoutes from "./routes/baseObjectRoutes.js";
import characterRoutes from "./routes/characterRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import spellRoutes from "./routes/spellRoutes.js";
import monsterRoutes from "./routes/monsterRoutes.js";
import campaignRoutes from "./routes/campaignRoutes.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import mapRoutes from "./routes/mapRoutes.js";
import { errorHandler, notFoundHandler, requestLogger } from "./middlewares/errorHandler.js";
import { logger } from "./utils/logger.js";

const app = express();
const httpServer = createServer(app);
const PORT = process.env.APP_PORT || 3000;

// Detrás de un proxy inverso, la IP real del cliente llega en X-Forwarded-For.
// Solo se acepta esa cabecera de proxies en redes locales o privadas, así un
// cliente que conecte directamente desde Internet no puede falsear su IP.
app.set("trust proxy", ["loopback", "linklocal", "uniquelocal"]);

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map(o => o.trim());

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));
app.use(express.json());
app.use(express.static("dist")); // sirve el build del cliente copiado en server/dist
// express.static ignora las carpetas ocultas: .well-known (app Android) va aparte
app.use("/.well-known", express.static("dist/.well-known"));
app.use(requestLogger);  
app.get("/", (req, res) => {
    res.json({ status: "ok", api: "StrongerThings - D&D 5e" });
});

app.use("/api/auth", authRoutes);
app.use("/api/objects", baseObjectRoutes);
app.use("/api/characters", characterRoutes);
app.use("/api/spells", spellRoutes);
app.use("/api/monsters", monsterRoutes);
app.use("/api/campaigns", campaignRoutes);
app.use("/api/sessions",  sessionRoutes);
app.use("/api/maps",      mapRoutes);
app.use("/api/admin",     adminRoutes);
   // Middleware global de errores

// Al recargar una ruta del cliente (p. ej. /campaigns) devuelve la web.
// La API y los archivos que no existen siguen respondiendo 404.
app.use((req, res, next) => {
    const isPage = req.method === "GET"
        && !/^\/api(\/|$)/i.test(req.path)
        && !req.path.includes(".")
        && req.accepts("html");
    if (!isPage) return next();
    res.sendFile("index.html", { root: "dist" }, err => { if (err) next(); });
});

app.use(notFoundHandler);
app.use(errorHandler);

const start = async () => {
    try {
        await connectMongo();
        initSocket(httpServer);
        httpServer.on("error", (err) => {
            if (err.code === "EADDRINUSE") {
                console.error(`💥 Puerto ${PORT} en uso. Ejecuta: fuser -k ${PORT}/tcp`);
            } else {
                console.error("💥 Error del servidor HTTP:", err.message);
            }
            process.exit(1);
        });
        httpServer.listen(PORT, () => {
            logger.info(`🚀 StrongerThings API + Socket.io en http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error("💥 No se pudo arrancar la app:", error.message);
        process.exit(1);
    }
};

start();