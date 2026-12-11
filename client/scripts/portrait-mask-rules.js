/**
 * Reglas para separar cada retrato en zonas (piel, pelo, ojos, cuernos, armadura, ropa).
 *
 * Cada regla recibe un píxel del retrato de 256×256 — posición (x, y) y color en OKLCH:
 * L luminosidad 0-1, C croma (saturación) y h tono en grados — y devuelve su zona
 * (ZONE.skin, ZONE.hair…) o 0 si no se puede recolorear. El fondo no hace falta: el
 * generador lo rellena solo desde los bordes con los píxeles que quedan sin zona. El orden de las comprobaciones
 * decide qué zona gana cuando un color encaja en varias.
 */
export const ZONE = { skin: 1, hair: 2, eyes: 3, horns: 4, armor: 5, cloth: 6, background: 7 };

/** Dentro del rectángulo [x0, y0, x1, y1] */
export const inBox = (x, y, [x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
/** Tono entre a y b grados (admite rangos que pasan por 0, p. ej. 340-25) */
export const hueIn = (h, a, b) => (a <= b ? h >= a && h <= b : h >= a || h <= b);

export const RULES = {
    "dwarf-paladin-m": ({ x, y, L, C, h }) => {
        if (inBox(x, y, [100, 55, 180, 122]) && L > 0.58 && C < 0.12 && hueIn(h, 30, 80)) return ZONE.skin;
        if (inBox(x, y, [84, 80, 104, 104]) && L > 0.5 && C < 0.12 && hueIn(h, 30, 80)) return ZONE.skin;    // oreja
        if (inBox(x, y, [65, 25, 190, 222]) && L > 0.2 && L < 0.75 && C > 0.07 && hueIn(h, 25, 62)) return ZONE.hair;
        if (y > 112 && C < 0.035 && L > 0.42) return ZONE.armor;                                            // placas de acero
        return 0;
    },

    "tiefling-druid-f": ({ x, y, L, C, h }) => {
        const pink = hueIn(h, 340, 25) && C > 0.05;
        if (pink && L > 0.25 && inBox(x, y, [60, 15, 185, 72]) && !inBox(x, y, [105, 50, 170, 72])) return ZONE.horns;
        if (inBox(x, y, [128, 84, 178, 102]) && L > 0.6 && hueIn(h, 90, 130) && C > 0.05) return ZONE.eyes;
        if (pink && L > 0.22) return ZONE.skin;
        // Pelo negro: casi sin croma; el fondo verde oscuro tiene tono 150-160
        if (inBox(x, y, [60, 30, 195, 200]) && L < 0.33 && (C < 0.015 || (C < 0.035 && !hueIn(h, 120, 175)))) return ZONE.hair;
        // Túnica verde (tono 95-140); el fondo, más apagado, tiene tono 150-160
        if (y > 130 && L > 0.3 && C > 0.045 && hueIn(h, 95, 140)) return ZONE.cloth;
        return 0;
    },

    "tiefling-rogue-f": ({ x, y, L, C, h }) => {
        const blue = hueIn(h, 225, 300) && C > 0.045;
        const hornBox = inBox(x, y, [22, 12, 118, 112]) || inBox(x, y, [160, 15, 215, 105]);
        if (inBox(x, y, [110, 90, 180, 112]) && hueIn(h, 60, 100) && C > 0.08) return ZONE.eyes;
        if (blue && hornBox && !inBox(x, y, [52, 68, 84, 96]) && !(x > 100 && y > 60)) return ZONE.horns;
        if (blue && L > 0.3) return ZONE.skin;
        // Pelo negro azulado (tono 230-290); el fondo morado tiene tono 295-320
        if (inBox(x, y, [40, 15, 215, 160]) && L < 0.34 && C < 0.045 && (C < 0.014 || hueIn(h, 220, 292))) return ZONE.hair;
        if (y > 165 && L > 0.18 && L < 0.5 && hueIn(h, 0, 50) && C > 0.04) return ZONE.cloth;
        return 0;
    },
    "tiefling-fighter-m": ({ x, y, L, C, h }) => {
        const hornBox = inBox(x, y, [50, 20, 135, 112]) || inBox(x, y, [158, 22, 208, 108]);
        if (inBox(x, y, [125, 84, 182, 100]) && L > 0.6 && C > 0.09 && hueIn(h, 55, 100)) return ZONE.eyes;
        if (hornBox && L > 0.32 && C > 0.025 && hueIn(h, 45, 90)) return ZONE.horns;                     // cuernos de carnero
        if (inBox(x, y, [78, 30, 212, 172]) && C > 0.055 && hueIn(h, 5, 40)) return ZONE.skin;
        // Pelo negro: tiene casi el mismo color que el fondo, así que se limita a la silueta de la cabeza
        const bg = hueIn(h, 280, 320) && C > 0.011 && L > 0.18 && L < 0.25;                                // azul noche uniforme
        if ((inBox(x, y, [96, 14, 176, 58]) || inBox(x, y, [86, 48, 112, 104])) && L < 0.36 && C < 0.03 && !bg) return ZONE.hair;
        if (y >= 172 && inBox(x, y, [90, 172, 215, 256]) && C > 0.04 && hueIn(h, 0, 35)) return ZONE.cloth;  // túnica granate
        if (y > 125 && L > 0.3 && C < 0.03) return ZONE.armor;
        return 0;
    },

    "tiefling-paladin-m": ({ x, y, L, C, h }) => {
        const hornBox = inBox(x, y, [55, 6, 112, 60]) || inBox(x, y, [166, 6, 208, 62]) || inBox(x, y, [148, 6, 166, 42]);
        if (inBox(x, y, [128, 84, 182, 100]) && L > 0.6 && C > 0.09 && hueIn(h, 55, 100)) return ZONE.eyes;
        if (hornBox && C > 0.05 && (hueIn(h, 10, 40) || hueIn(h, 55, 95))) return ZONE.horns;            // rojos con puntas doradas
        if (inBox(x, y, [100, 176, 200, 256]) && L > 0.6 && C < 0.07) return ZONE.cloth;                 // tabardo blanco
        if (inBox(x, y, [50, 28, 215, 140]) && L > 0.6 && C < 0.05) return ZONE.hair;                     // pelo blanco
        if (inBox(x, y, [118, 96, 192, 150]) && L < 0.34 && C < 0.05 && hueIn(h, 0, 60)) return ZONE.hair;   // barba oscura (cálida; el fondo es azulado)
        if (C > 0.06 && hueIn(h, 10, 40) && y < 190) return ZONE.skin;
        if (y > 120 && L > 0.3 && C < 0.03) return ZONE.armor;
        return 0;
    },

    "tiefling-ranger-f": ({ x, y, L, C, h }) => {
        const hornBox = inBox(x, y, [62, 18, 126, 62]) || inBox(x, y, [148, 18, 188, 62]);
        if (inBox(x, y, [118, 84, 172, 100]) && L > 0.65 && C > 0.09 && hueIn(h, 100, 145)) return ZONE.eyes;
        if (hornBox && C > 0.07 && hueIn(h, 15, 42)) return ZONE.horns;
        if (C > 0.085 && L > 0.3 && hueIn(h, 22, 42)) return ZONE.skin;
        if (y > 140 && L > 0.28 && C > 0.033 && hueIn(h, 100, 135)) return ZONE.cloth;                  // capa verde
        if (inBox(x, y, [50, 22, 205, 205]) && L < 0.4 && C > 0.015 && C < 0.08 && hueIn(h, 25, 75)) return ZONE.hair;   // castaño oscuro
        return 0;
    },
    "tiefling-sorcerer-m": ({ x, y, L, C, h }) => {
        const hornBox = inBox(x, y, [66, 8, 122, 72]) || inBox(x, y, [158, 8, 198, 72]);
        if (inBox(x, y, [128, 92, 182, 108]) && C > 0.1 && hueIn(h, 305, 345)) return ZONE.eyes;
        if (hornBox && C > 0.06 && hueIn(h, 290, 325) && L > 0.37) return ZONE.horns;                   // el fondo es más oscuro (L 0,31)
        if (inBox(x, y, [78, 22, 195, 112]) && L > 0.5 && C < 0.04) return ZONE.hair;                     // pelo plateado
        if (L > 0.42 && C > 0.05 && hueIn(h, 260, 300)) return ZONE.skin;                                 // el fondo morado es más oscuro
        // Túnica negra (los ribetes morados tienen el mismo color que el fondo y se quedan como están)
        if (inBox(x, y, [55, 140, 256, 256]) && L < 0.42 && L > 0.18 && C < 0.02) return ZONE.cloth;
        return 0;
    },

    "tiefling-warlock-f": ({ x, y, L, C, h }) => {
        const hornBox = inBox(x, y, [58, 4, 122, 70]) || inBox(x, y, [148, 4, 192, 70]);
        const hairBox = inBox(x, y, [55, 40, 212, 150]);                                                     // más abajo el pelo negro se confunde con la túnica
        if (inBox(x, y, [112, 86, 168, 100]) && C > 0.06 && hueIn(h, 115, 155)) return ZONE.eyes;
        if (hornBox && L > 0.28 && L < 0.55 && C < 0.03 && hueIn(h, 30, 80)) return ZONE.horns;
        if (inBox(x, y, [100, 44, 142, 78]) && L > 0.55 && C < 0.02) return ZONE.hair;                    // mechón blanco
        const grayBody = inBox(x, y, [95, 55, 188, 175]) || inBox(x, y, [115, 185, 205, 256]);
        if (grayBody && L > 0.38 && C < 0.025) return ZONE.skin;                                          // piel gris ceniza
        if (hairBox && L < 0.33 && C < 0.02) return ZONE.hair;
        const bg = hueIn(h, 135, 175) && C > 0.012;                                                        // fondo verde oscuro
        if (inBox(x, y, [40, 150, 235, 256]) && L < 0.4 && L > 0.12 && C < 0.022 && !bg) return ZONE.cloth;  // túnica oscura
        return 0;
    },

    "tiefling-wizard-m": ({ x, y, L, C, h }) => {
        const hornBox = inBox(x, y, [58, 8, 112, 62]) || inBox(x, y, [150, 8, 200, 62]);
        if (inBox(x, y, [125, 88, 182, 102]) && L > 0.55 && C > 0.05 && hueIn(h, 200, 260)) return ZONE.eyes;
        if (hornBox && C > 0.06 && hueIn(h, 15, 40)) return ZONE.horns;
        if (inBox(x, y, [118, 112, 178, 158]) && L < 0.36 && (C < 0.012 || hueIn(h, 0, 70))) return ZONE.hair;   // perilla (el fondo es azulado)
        if (inBox(x, y, [80, 28, 200, 96]) && C < 0.015 && L < 0.6) return ZONE.hair;                      // pelo negro y canoso
        if (C > 0.06 && hueIn(h, 15, 45)) return ZONE.skin;
        if (y > 135 && L > 0.3 && C > 0.012 && C < 0.09 && hueIn(h, 230, 275)) return ZONE.cloth;          // túnica azul
        return 0;
    }
};
