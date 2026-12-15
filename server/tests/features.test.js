import { describe, it, expect, vi } from "vitest";
import { hasFeature } from "../src/shared/features.js";
import { featureRequired } from "../src/middlewares/featureRequired.js";

const user = (...features) => ({ role: "user", features });

describe("permisos por usuario", () => {
    it("tener la sección no da la IA", () => {
        expect(hasFeature(user("maps"), "maps")).toBe(true);
        expect(hasFeature(user("maps"), "ai-maps")).toBe(false);
    });

    it("la IA necesita su sección y es independiente de la otra", () => {
        expect(hasFeature(user("maps", "ai-maps"), "ai-maps")).toBe(true);
        expect(hasFeature(user("maps", "ai-maps"), "ai-encounters")).toBe(false);
        expect(hasFeature(user("campaigns", "ai-maps"), "ai-maps")).toBe(false);
    });

    it("el admin lo tiene todo y sin usuario o con permiso desconocido, nada", () => {
        expect(hasFeature({ role: "admin" }, "ai-maps")).toBe(true);
        expect(hasFeature(null, "maps")).toBe(false);
        expect(hasFeature(user("otro"), "otro")).toBe(false);
    });

    it("el middleware responde 403 sin permiso", () => {
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        const next = vi.fn();
        featureRequired("ai-maps")({ user: user("maps") }, res, next);
        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });
});
