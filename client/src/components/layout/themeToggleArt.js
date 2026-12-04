/**
 * Dibujo del interruptor de modo, píxel a píxel. Cada capa es una lista de
 * tramos horizontales { x, y, w, fill } sobre una rejilla de 36 × 17.
 * Cada color es una variable CSS (--tt-n-* de noche, --tt-d-* de día) para que
 * cada estilo visual ponga su paleta; el valor por defecto es el original.
 */
const WIDTH = 36;
const HEIGHT = 17;
const KNOB = 15; // diámetro de la bola; recorre de x=1 a x=20

const MOON = [
    "....ooooo..",
    "..ooCCCo...",
    ".oCCCo.....",
    ".oCCo......",
    "oCCCo......",
    "oCCCo......",
    "oCCCCo.....",
    ".oCCCCooooo",
    ".oCCCCCCCCo",
    "..ooCCCCoo.",
    "....oooo..."
];
// R = rayos, C = aro, d = centro
const SUN = [
    ".....R.....",
    ".R...R...R.",
    "..R.....R..",
    "....CCC....",
    "...CdddC...",
    "RR.CdddC.RR",
    "...CdddC...",
    "....CCC....",
    "..R.....R..",
    ".R...R...R.",
    ".....R....."
];

/** Une en tramos los píxeles seguidos del mismo color. */
const paint = (width, height, colorAt) => {
    const runs = [];
    for (let y = 0; y < height; y++) {
        let run = null;
        for (let x = 0; x < width; x++) {
            const fill = colorAt(x, y);
            if (run && run.fill === fill) { run.w++; continue; }
            run = fill ? { x, y, w: 1, fill } : null;
            if (run) runs.push(run);
        }
    }
    return runs;
};

const stamp = (rows, palette, left, top) =>
    paint(rows[0].length, rows.length, (x, y) => palette[rows[y][x]])
        .map(run => ({ ...run, x: run.x + left, y: run.y + top }));

const points = (list, fill) => list.map(([x, y]) => ({ x, y, w: 1, fill }));

/** Cápsula del fondo: borde oscuro, aro de color y relleno. */
const track = ({ outline, ring, edge, inner }) => {
    const radius = HEIGHT / 2;
    const inside = (x, y, shrink) => {
        const centre = Math.min(Math.max(x + 0.5, radius), WIDTH - radius);
        return Math.hypot(x + 0.5 - centre, y + 0.5 - radius) <= radius - shrink;
    };
    return paint(WIDTH, HEIGHT, (x, y) =>
        !inside(x, y, 0) ? null
            : !inside(x, y, 1) ? outline
            : !inside(x, y, 2) ? ring
            : !inside(x, y, 3) ? edge
            : inner);
};

const knob = ({ outline, face, shade, shine }) => {
    const radius = KNOB / 2;
    const disc = paint(KNOB, KNOB, (x, y) => {
        const distance = Math.hypot(x + 0.5 - radius, y + 0.5 - radius);
        if (distance > radius) return null;
        if (distance > radius - 1.1) return outline;
        return distance > radius - 2.2 && x + y > KNOB + 1 ? shade : face;
    });
    return [...disc, ...points([[4, 2], [5, 2], [3, 3], [2, 4]], shine)].map(run => ({ ...run, x: run.x + 1, y: run.y + 1 }));
};

// la bola queda en x=1 de noche y en x=20 de día; el dibujo va 2 px más adentro
const ICON = { x: 3, y: 3 };

export const TOGGLE = {
    width: WIDTH,
    height: HEIGHT,
    night: {
        track: [
            ...track({ outline: "var(--tt-n-outline, #050b24)", ring: "var(--tt-n-ring, #3f6fe0)", edge: "var(--tt-n-inner, #1b2a58)", inner: "var(--tt-n-inner, #1b2a58)" }),
            // sol apagado, al otro lado
            ...stamp(SUN, { R: "var(--tt-n-off, #7f9be8)", C: "var(--tt-n-off, #7f9be8)" }, 22, 3)
        ],
        stars: points([[19, 4], [18, 11], [20, 13]], "var(--tt-n-star, #e8f0ff)"),
        knob: knob({ outline: "var(--tt-n-outline, #050b24)", face: "var(--tt-n-knob, #4766bd)", shade: "var(--tt-n-knob-shade, #35509c)", shine: "var(--tt-n-knob-shine, #cfe0ff)" }),
        // la luna pesa hacia la izquierda: 1 px más centrada
        icon: stamp(MOON, { o: "var(--tt-n-outline, #050b24)", C: "var(--tt-n-icon, #fff7e0)" }, ICON.x + 1, ICON.y)
    },
    day: {
        track: [
            ...track({ outline: "var(--tt-d-outline, #23060a)", ring: "var(--tt-d-ring, #ffd34a)", edge: "var(--tt-d-edge, #f79e0c)", inner: "var(--tt-d-inner, #fdf0cd)" }),
            // luna apagada, al otro lado
            ...stamp(MOON, { o: "var(--tt-d-off-line, #e9b949)", C: "var(--tt-d-off, #ffe9a0)" }, 3, 3)
        ],
        stars: points([[17, 4], [16, 12]], "var(--tt-d-star, #f79e0c)"),
        knob: knob({ outline: "var(--tt-d-outline, #23060a)", face: "var(--tt-d-knob, #fdb013)", shade: "var(--tt-d-knob-shade, #e07d06)", shine: "var(--tt-d-knob-shine, #ffe45c)" }),
        rays: stamp(SUN, { R: "var(--tt-d-ray, #fff6dc)" }, ICON.x, ICON.y),
        icon: stamp(SUN, { C: "var(--tt-d-icon, #fff6dc)", d: "var(--tt-d-core, #ef9404)" }, ICON.x, ICON.y)
    }
};
