import { Router } from "express";
import {
    listMaps, getMap, createMap, updateMap, deleteMap, generateMap,
    listTokenTemplates, saveTokenTemplate, deleteTokenTemplate
} from "../controllers/mapController.js";
import { authRequired }              from "../middlewares/authRequired.js";
import { featureRequired }           from "../middlewares/featureRequired.js";
import { validateBody, validateObjectId } from "../middlewares/validateBody.js";
import { rateLimit }               from "../middlewares/rateLimit.js";

const router = Router();

// Cada generación consume créditos de la API de Anthropic
const generateLimit = rateLimit({
    max: 10,
    windowMs: 60 * 60 * 1000,
    keyFn: (req) => req.user._id.toString(),
    message: "Has alcanzado el límite de mapas generados por hora."
});

router.use(authRequired);
router.use(featureRequired("maps"));

// POST /generate debe ir antes de /:id para que "generate" no sea capturado
// como un ObjectId (validateObjectId lo rechazaría de todos modos, pero
// es más limpio tener la ruta explícita primero).
router.post("/generate", featureRequired("ai-maps"), generateLimit, validateBody(["prompt"]), generateMap);

// Tokens guardados, comunes a todos los mapas (antes de /:id)
router.get("/token-templates",        listTokenTemplates);
router.post("/token-templates",       validateBody(["name", "kind"]), saveTokenTemplate);
router.delete("/token-templates/:id", validateObjectId(), deleteTokenTemplate);

router.get("/",    listMaps);
router.post("/",   validateBody(["name"]), createMap);
router.get("/:id",      validateObjectId(), getMap);
router.get("/:id/room", validateObjectId());
router.put("/:id",      validateObjectId(), updateMap);
router.delete("/:id",   validateObjectId(), deleteMap);

export default router;
