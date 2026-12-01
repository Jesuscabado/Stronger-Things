/**
 * Limitador de peticiones en memoria (ventana fija). Suficiente para una sola
 * instancia del servidor; los contadores se pierden al reiniciar.
 *
 * Uso: router.post("/login", rateLimit({ max: 10, windowMs: 60_000 }), login)
 */
export const rateLimit = ({ max, windowMs, keyFn = (req) => req.ip, message }) => {
    const hits = new Map();

    // Purga periódica de ventanas caducadas para que el mapa no crezca sin límite
    setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
    }, windowMs).unref();

    return (req, res, next) => {
        const now = Date.now();
        const key = keyFn(req);
        let entry = hits.get(key);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }
        if (++entry.count > max) {
            res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
            return res.status(429).json({
                message: message || "Demasiados intentos. Espera unos minutos y vuelve a probar."
            });
        }
        next();
    };
};
