// Tamaño de un mapa según la pantalla en la que se va a ver.
//   screen: el mapa llena la pantalla (misma proporción) con casillas de un tamaño elegido.
//   mini:   cada casilla mide 1 pulgada (2,54 cm) en una tele tumbada, para usar miniaturas.

export const MAX_COLS = 80;
export const MAX_ROWS = 48;
const MIN_SIDE = 5;

export const SCREEN_PRESETS = [
    { width: 1366, height: 768,  label: "1366 × 768 (portátil)" },
    { width: 1920, height: 1080, label: "1920 × 1080 (Full HD)" },
    { width: 2560, height: 1440, label: "2560 × 1440 (2K)" },
    { width: 3840, height: 2160, label: "3840 × 2160 (4K)" }
];

// Casillas que caben de alto en la pantalla
export const CELL_SIZES = [
    { id: "grande",  label: "Grandes",  rows: 15 },
    { id: "media",   label: "Medianas", rows: 20 },
    { id: "pequena", label: "Pequeñas", rows: 27 }
];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/** Resolución física de la pantalla en la que se está viendo la página */
export function detectScreen() {
    const dpr = window.devicePixelRatio || 1;
    return {
        width:  Math.round(window.screen.width  * dpr),
        height: Math.round(window.screen.height * dpr)
    };
}

/** Píxeles por pulgada de una pantalla de esa resolución y diagonal */
export const pixelsPerInch = (width, height, diagonal) =>
    Math.hypot(width, height) / diagonal;

/**
 * Calcula columnas y filas.
 * display: { mode: "screen", width, height, cellRows } | { mode: "mini", width, height, diagonal }
 */
export function gridForDisplay(display) {
    const { width, height } = display;
    let cols, rows;
    if (display.mode === "mini") {
        const ppi = pixelsPerInch(width, height, display.diagonal);
        cols = Math.floor(width  / ppi);
        rows = Math.floor(height / ppi);
    } else {
        rows = display.cellRows;
        cols = Math.round(rows * width / height);
    }
    return {
        cols: clamp(cols, MIN_SIDE, MAX_COLS),
        rows: clamp(rows, MIN_SIDE, MAX_ROWS)
    };
}

/** ¿La pantalla actual es la del mapa? (misma resolución, en cualquier orientación) */
export function isSameScreen(display) {
    if (!display?.width) return false;
    const { width, height } = detectScreen();
    const near = (a, b) => Math.abs(a - b) <= 2;
    return (near(width, display.width) && near(height, display.height))
        || (near(width, display.height) && near(height, display.width));
}

/**
 * Escala del lienzo para que una casilla de cellPx (px de dibujo) mida 1 pulgada real
 * en la pantalla configurada. Devuelve null si el mapa no es para miniaturas.
 */
export function realSizeScale(display, cellPx) {
    if (display?.mode !== "mini" || !display.diagonal) return null;
    const ppi = pixelsPerInch(display.width, display.height, display.diagonal);
    return ppi / (window.devicePixelRatio || 1) / cellPx;
}
