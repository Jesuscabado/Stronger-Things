/**
 * Dibujo del interruptor de modo, píxel a píxel. Cada capa es una lista de
 * tramos horizontales { x, y, w, fill } sobre una rejilla de 36 × 17.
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
            ...track({ outline: "#050b24", ring: "#3f6fe0", edge: "#1b2a58", inner: "#1b2a58" }),
            // sol apagado, al otro lado
            ...stamp(SUN, { R: "#7f9be8", C: "#7f9be8" }, 22, 3)
        ],
        stars: points([[19, 4], [18, 11], [20, 13]], "#e8f0ff"),
        knob: knob({ outline: "#050b24", face: "#4766bd", shade: "#35509c", shine: "#cfe0ff" }),
        // la luna pesa hacia la izquierda: 1 px más centrada
        icon: stamp(MOON, { o: "#050b24", C: "#fff7e0" }, ICON.x + 1, ICON.y)
    },
    day: {
        track: [
            ...track({ outline: "#23060a", ring: "#ffd34a", edge: "#f79e0c", inner: "#fdf0cd" }),
            // luna apagada, al otro lado
            ...stamp(MOON, { o: "#e9b949", C: "#ffe9a0" }, 3, 3)
        ],
        stars: points([[17, 4], [16, 12]], "#f79e0c"),
        knob: knob({ outline: "#23060a", face: "#fdb013", shade: "#e07d06", shine: "#ffe45c" }),
        rays: stamp(SUN, { R: "#fff6dc" }, ICON.x, ICON.y),
        icon: stamp(SUN, { C: "#fff6dc", d: "#ef9404" }, ICON.x, ICON.y)
    }
};
