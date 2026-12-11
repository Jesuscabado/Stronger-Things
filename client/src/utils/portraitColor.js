/**
 * Recoloreado de retratos pixel art por zonas (piel, pelo, ojos…).
 *
 * Cada retrato tiene una máscara: un byte por píxel con el número de su zona
 * (0 = sin zona). Al elegir un color para una zona, cada píxel conserva su
 * luminosidad relativa (luces y sombras) y toma el tono del color elegido.
 * Se trabaja en OKLab para que el cambio de tono no altere el brillo percibido.
 * Sin dependencias: lo usan el navegador y los scripts de importación.
 */

export const REGIONS = [
    { id: 1, key: "skin",   name: "Piel" },
    { id: 2, key: "hair",   name: "Pelo y barba" },
    { id: 3, key: "eyes",   name: "Ojos" },
    { id: 4, key: "horns",  name: "Cuernos" },
    { id: 5, key: "armor",  name: "Armadura" },
    { id: 6, key: "cloth",  name: "Ropa" },
    { id: 7, key: "background", name: "Fondo" }
];

// Colores rápidos por zona (además del selector libre)
export const SWATCHES = {
    skin:  ["#f6d7c3", "#e8b896", "#c68863", "#8d5a3b", "#5b3a29", "#b9c7e8", "#7f8fc9", "#c06c8c", "#a8485a", "#8fae8a", "#9a9a9a"],
    hair:  ["#1d1a1a", "#4a2e1f", "#8a4b26", "#b5522a", "#d9a441", "#efe0a8", "#d8d8d8", "#ffffff", "#6b2a8a", "#2d5fa8", "#3f7d4a"],
    eyes:  ["#e8b02a", "#6fbf3a", "#3a8fd9", "#7a4a2a", "#9a9a9a", "#d93a3a", "#b05ad9", "#f2f2f2"],
    horns: ["#d9cdb8", "#7a6a58", "#3a3030", "#8a8fb5", "#a04040", "#c9a24a"],
    armor: ["#c9ccd3", "#d9a441", "#b87333", "#3a3a40", "#8a6a4a", "#6a8fb0"],
    cloth: ["#3f6a3a", "#6a2a2a", "#2a3f6a", "#4a2a5a", "#8a6a3a", "#2a2a2a", "#d9d0b8"],
    background: ["#1c1626", "#16203a", "#17301f", "#3a1518", "#2b2b2b", "#3a2c16", "#2a3a4a", "#4a1f3f", "#d9cfb6"]
};

/* ── Color: sRGB ↔ OKLab ─────────────────────────────────────────────── */
const toLin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const toSrgb = (c) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    return Math.max(0, Math.min(255, Math.round(v * 255)));
};

export const rgbToOklab = (r, g, b) => {
    const lr = toLin(r), lg = toLin(g), lb = toLin(b);
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return [
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    ];
};

export const oklabToRgb = (L, a, b) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [
        toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
        toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
        toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
    ];
};

export const hexToRgb = (hex) => {
    const n = parseInt(hex.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/* ── Recoloreado ─────────────────────────────────────────────────────── */

/** Luminosidad media, croma medio y luminosidad del contorno (los píxeles más oscuros) de una zona. */
const regionStats = (rgba, mask, region) => {
    const Ls = [];
    let L = 0, C = 0;
    for (let i = 0; i < mask.length; i++) {
        if (mask[i] !== region) continue;
        const [l, a, b] = rgbToOklab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
        L += l; C += Math.hypot(a, b); Ls.push(l);
    }
    if (!Ls.length) return null;
    Ls.sort((x, y) => x - y);
    return { L: L / Ls.length, C: C / Ls.length, outline: Math.min(OUTLINE, Ls[Math.floor(Ls.length * 0.08)]) };
};

// Por debajo de esta luminosidad un píxel se considera contorno y no se aclara
const OUTLINE = 0.17;

/**
 * Devuelve una copia de rgba con las zonas recoloreadas.
 * colors: { skin: "#hex", hair: "#hex", … } (las zonas sin color se dejan igual)
 */
export const recolor = (rgba, mask, colors) => {
    const out = new Uint8ClampedArray(rgba);
    for (const region of REGIONS) {
        const hex = colors?.[region.key];
        if (!hex) continue;
        const stats = regionStats(rgba, mask, region.id);
        if (!stats) continue;
        const [tL, ta, tb] = rgbToOklab(...hexToRgb(hex));
        const tC = Math.hypot(ta, tb);
        const hue = Math.atan2(tb, ta);
        for (let i = 0; i < mask.length; i++) {
            if (mask[i] !== region.id) continue;
            const [l, a, b] = rgbToOklab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
            // Misma distancia a la media que el original: conserva el sombreado
            // Los contornos conservan su oscuridad (si no, un pelo negro pasado a rubio pierde la línea)
            const L = l <= stats.outline ? l : Math.max(0, Math.min(1, tL + (l - stats.L)));
            const C = stats.C > 0.005 ? tC * (Math.hypot(a, b) / stats.C) : tC;
            const [r, g, bb] = oklabToRgb(L, C * Math.cos(hue), C * Math.sin(hue));
            out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = bb;
        }
    }
    return out;
};

/* ── Varita mágica (para preparar las máscaras) ──────────────────────── */

/**
 * Selecciona los píxeles de color parecido al del punto (x, y).
 * contiguous: solo los conectados con él; si no, todos los de la imagen.
 * Devuelve un Uint8Array con 1 en los píxeles seleccionados.
 */
export const magicWand = (rgba, width, height, x, y, tolerance = 0.08, contiguous = true) => {
    const lab = (i) => rgbToOklab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    const seed = lab(y * width + x);
    const near = (i) => {
        const [l, a, b] = lab(i);
        return Math.hypot(l - seed[0], a - seed[1], b - seed[2]) <= tolerance;
    };
    const sel = new Uint8Array(width * height);
    if (!contiguous) {
        for (let i = 0; i < sel.length; i++) if (near(i)) sel[i] = 1;
        return sel;
    }
    const stack = [y * width + x];
    const seen = new Uint8Array(width * height);
    seen[stack[0]] = 1;
    while (stack.length) {
        const i = stack.pop();
        if (!near(i)) continue;
        sel[i] = 1;
        const px = i % width, py = (i / width) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = px + dx, ny = py + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const j = ny * width + nx;
            if (!seen[j]) { seen[j] = 1; stack.push(j); }
        }
    }
    return sel;
};
