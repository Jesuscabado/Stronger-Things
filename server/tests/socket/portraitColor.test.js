import { describe, it, expect } from "vitest";
import { rgbToOklab, oklabToRgb, recolor, magicWand, hexToRgb } from "../../../client/src/utils/portraitColor.js";

describe("portraitColor (editor de retratos)", () => {
    it("OKLab ida y vuelta conserva el color", () => {
        for (const c of [[0, 0, 0], [255, 255, 255], [181, 82, 42], [30, 60, 200]]) {
            expect(oklabToRgb(...rgbToOklab(...c))).toEqual(c);
        }
    });

    // 4 píxeles: contorno oscuro, sombra, medio y luz; todos de la zona 2 (pelo)
    const rgba = new Uint8ClampedArray([20, 10, 8, 255, 120, 50, 20, 255, 181, 82, 42, 255, 230, 140, 90, 255]);
    const mask = new Uint8Array([2, 2, 2, 2]);
    const L = (arr, i) => rgbToOklab(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2])[0];

    it("recolorea solo la zona elegida y conserva el orden de luces y sombras", () => {
        const out = recolor(rgba, mask, { hair: "#2d5fa8" });
        expect(out).not.toEqual(rgba);
        expect(L(out, 1)).toBeLessThan(L(out, 2));
        expect(L(out, 2)).toBeLessThan(L(out, 3));
        const [, a, b] = rgbToOklab(out[8], out[9], out[10]);
        const [, ta, tb] = rgbToOklab(...hexToRgb("#2d5fa8"));
        expect(Math.atan2(b, a)).toBeCloseTo(Math.atan2(tb, ta), 1);   // mismo tono que el elegido
    });

    it("el contorno no se aclara al pasar a un color claro", () => {
        const out = recolor(rgba, mask, { hair: "#efe0a8" });
        expect(L(out, 0)).toBeCloseTo(L(rgba, 0), 2);
    });

    it("sin colores no cambia nada y otras zonas no se tocan", () => {
        expect(recolor(rgba, mask, {})).toEqual(rgba);
        expect(recolor(rgba, mask, { skin: "#e8b896" })).toEqual(rgba);
    });

    it("la varita selecciona los píxeles parecidos conectados", () => {
        // 3×1: rojo, rojo, azul
        const img = new Uint8ClampedArray([200, 0, 0, 255, 205, 5, 5, 255, 0, 0, 200, 255]);
        expect([...magicWand(img, 3, 1, 0, 0, 0.05)]).toEqual([1, 1, 0]);
    });
});
