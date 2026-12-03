import { Router } from "express";
import { register, login, me, toggleDM, googleLogin, deleteMe, setUiStyle } from "../controllers/authController.js";
import { validateBody } from "../middlewares/validateBody.js";
import { authRequired } from "../middlewares/authRequired.js";
import { rateLimit } from "../middlewares/rateLimit.js";

const router = Router();

const QUARTER_HOUR = 15 * 60 * 1000;
const loginLimit    = rateLimit({ max: 20, windowMs: QUARTER_HOUR });
const registerLimit = rateLimit({ max: 10, windowMs: QUARTER_HOUR });

router.post("/register", registerLimit, validateBody(["username", "email", "password"]), register);
router.post("/login", loginLimit, validateBody(["email", "password"]), login);
router.post("/google", loginLimit, googleLogin);
router.get("/me", authRequired, me);
router.patch("/me/dm", authRequired, toggleDM);
router.patch("/me/style", authRequired, setUiStyle);
router.delete("/me", authRequired, deleteMe);
export default router;
