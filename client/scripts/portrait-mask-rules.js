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

/** Dentro del polígono [[x, y], …]; sirve para separar zonas del mismo color, como cuernos y escamas */
export const inPoly = (x, y, pts) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
};
const inAny = (x, y, polys) => polys.some(p => inPoly(x, y, p));

// Siluetas que comparten varios retratos porque tienen la misma pose
/** Cuernos de carnero de los tiflin clérigo y artífice */
const RAM_HORNS = [
    [[100, 36], [118, 38], [131, 50], [139, 62], [136, 70], [122, 73], [112, 61], [98, 57], [88, 62], [84, 75], [87, 88], [94, 91], [97, 83], [100, 89], [95, 99], [84, 100], [74, 89], [71, 72], [75, 52], [86, 41]],
    [[164, 41], [175, 39], [183, 50], [181, 62], [167, 73], [161, 63], [167, 52]],
    [[188, 83], [188, 94], [178, 101], [171, 98], [171, 91], [181, 92]]
];
/** Cuernos y cabeza con cuello de los dracónidos que miran a la derecha */
const DRAGON_HORNS = [
    [[77, 19], [83, 31], [94, 38], [112, 42], [123, 51], [123, 60], [119, 71], [110, 67], [98, 58], [86, 49], [78, 38]],
    [[155, 19], [160, 31], [169, 42], [175, 52], [174, 64], [165, 62], [159, 58], [158, 48], [152, 37], [151, 28]]
];
const DRAGON_HEAD = [
    [[74, 28], [184, 28], [184, 124], [96, 124], [74, 112]],
    [[99, 118], [176, 118], [168, 138], [158, 143], [150, 163], [142, 161], [136, 147], [106, 130]]
];
/** Cota de malla de los clérigos: mangas y cuello */
const CLERIC_MAIL = [
    [[40, 164], [62, 176], [80, 200], [86, 220], [60, 212], [26, 188]],
    [[212, 172], [221, 192], [202, 212], [204, 194]],
    [[118, 157], [140, 163], [164, 160], [160, 172], [148, 179], [130, 171]]
];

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
    },

    "tiefling-barbarian-m": ({ x, y, L, C, h }) => {
        const horn = inPoly(x, y, [[119, 17], [113, 35], [117, 48], [134, 58], [137, 67], [128, 73], [112, 67], [102, 53], [100, 38], [108, 25]])
            || inPoly(x, y, [[177, 42], [189, 52], [184, 62], [171, 73], [163, 63], [169, 54]]);
        if (inBox(x, y, [126, 83, 168, 93]) && L > 0.55 && C > 0.09 && hueIn(h, 38, 110)) return ZONE.eyes;
        if (horn && L > 0.25 && C > 0.015 && hueIn(h, 45, 95)) return ZONE.horns;
        if (C > 0.055 && L > 0.25 && hueIn(h, 8, 38)) return ZONE.skin;                                    // el fondo granate es más oscuro
        const fur = inPoly(x, y, [[60, 120], [78, 128], [91, 143], [97, 162], [90, 190], [10, 190], [10, 130]]);
        const braid = inBox(x, y, [94, 100, 119, 186]) || inBox(x, y, [161, 115, 178, 184]);
        if ((inBox(x, y, [70, 28, 180, 146]) || braid) && L < 0.38 && C < 0.022 && !fur) return ZONE.hair;
        if ((inBox(x, y, [10, 120, 102, 196]) || inBox(x, y, [172, 125, 226, 192])) && L > 0.3 && C < 0.028) return ZONE.cloth;   // pieles
        return 0;
    },

    "tiefling-bard-f": ({ x, y, L, C, h }) => {
        const horn = inPoly(x, y, [[139, 68], [150, 54], [170, 47], [186, 51], [198, 65], [205, 85], [202, 103], [190, 115], [176, 112], [166, 103], [164, 93], [169, 101], [176, 105], [181, 97], [179, 83], [166, 73], [154, 80]])
            || inPoly(x, y, [[88, 48], [91, 52], [85, 66], [78, 74], [72, 67], [71, 57], [78, 50]])
            || inPoly(x, y, [[63, 96], [69, 102], [80, 108], [84, 117], [73, 116], [65, 108]]);
        const hat = inPoly(x, y, [[59, 82], [70, 89], [84, 88], [108, 78], [132, 66], [146, 58], [170, 47], [160, 38], [142, 26], [125, 26], [95, 33], [90, 55], [72, 75]]);
        if (inBox(x, y, [92, 93, 138, 106]) && L > 0.55 && C > 0.07 && hueIn(h, 55, 110)) return ZONE.eyes;
        if (horn && L > 0.24 && C > 0.03 && hueIn(h, 335, 48)) return ZONE.horns;
        if (hat) return C > 0.02 && hueIn(h, 315, 12) ? ZONE.cloth : 0;
        const chest = inPoly(x, y, [[92, 188], [108, 199], [124, 184], [124, 200], [102, 218], [92, 204]]);
        if ((inBox(x, y, [84, 70, 178, 150]) || chest) && L > 0.28 && C > 0.06 && hueIn(h, 350, 32)) return ZONE.skin;
        if (y > 144 && L > 0.22 && C > 0.06 && hueIn(h, 335, 14)) return ZONE.cloth;                       // jubón
        if (inBox(x, y, [36, 66, 194, 222]) && L < 0.5 && C < 0.065 && hueIn(h, 278, 350)) return ZONE.hair;   // el fondo azul tiene tono 265
        return 0;
    },

    "tiefling-cleric-m": ({ x, y, L, C, h }) => {
        if (inBox(x, y, [126, 83, 168, 94]) && L > 0.55 && C > 0.08 && hueIn(h, 50, 110)) return ZONE.eyes;
        if (inAny(x, y, RAM_HORNS) && L > 0.26 && C > 0.03 && hueIn(h, 0, 50)) return ZONE.horns;
        const neck = inPoly(x, y, [[107, 116], [166, 116], [158, 142], [150, 164], [141, 163], [133, 147], [108, 132]]);
        if ((inBox(x, y, [91, 55, 178, 118]) || neck) && L > 0.24 && C > 0.05 && hueIn(h, 355, 35)) return ZONE.skin;
        const braid = inPoly(x, y, [[96, 110], [108, 112], [118, 160], [117, 180], [108, 172], [99, 140]])
            || inPoly(x, y, [[160, 118], [168, 118], [176, 170], [172, 178], [165, 168], [160, 140]]);
        if ((inBox(x, y, [88, 32, 182, 124]) || braid) && L < 0.45 && C < 0.035 && !(hueIn(h, 115, 200) && C > 0.016)) return ZONE.hair;
        if (y > 122 && L > 0.2 && C > 0.035 && hueIn(h, 335, 16)) return ZONE.cloth;                       // capucha y estola granates
        if (inAny(x, y, CLERIC_MAIL) && L > 0.2 && C < 0.03 && !(hueIn(h, 115, 200) && C > 0.018)) return ZONE.armor;
        return 0;
    },

    "tiefling-artificer-m": ({ x, y, L, C, h }) => {
        const goggles = inBox(x, y, [126, 46, 153, 76]) || inBox(x, y, [165, 50, 184, 76]);
        if (inBox(x, y, [126, 83, 168, 94]) && L > 0.55 && C > 0.08 && hueIn(h, 50, 110)) return ZONE.eyes;
        if (inAny(x, y, RAM_HORNS) && L > 0.26 && C > 0.03 && hueIn(h, 0, 46)) return ZONE.horns;
        const neck = inPoly(x, y, [[107, 116], [166, 116], [160, 140], [160, 164], [142, 164], [128, 146], [108, 132]]);
        if ((inBox(x, y, [91, 64, 178, 118]) || neck) && L > 0.24 && C > 0.06 && hueIn(h, 355, 30)) return ZONE.skin;
        const bg = hueIn(h, 238, 266) && C > 0.03 && L > 0.31;
        if (inBox(x, y, [84, 27, 182, 132]) && !goggles && L < 0.55 && C < 0.04 && !bg && (C < 0.016 || hueIn(h, 235, 350))) return ZONE.hair;
        if (inBox(x, y, [80, 163, 172, 236]) && L > 0.38 && C > 0.066 && hueIn(h, 44, 100)) return ZONE.armor;   // guantelete de latón
        const sleeve = inPoly(x, y, [[29, 188], [43, 158], [62, 148], [76, 155], [92, 180], [98, 190], [93, 214], [82, 222], [50, 206]])
            || inPoly(x, y, [[193, 151], [207, 158], [218, 194], [201, 214], [193, 190]]);
        if (sleeve && L > 0.18 && C < 0.066 && hueIn(h, 10, 95)) return ZONE.cloth;
        if (y > 118 && L > 0.2 && L < 0.62 && C > 0.012 && C < 0.066 && hueIn(h, 49, 95)) return ZONE.cloth;    // camisa; el cuero es más rojizo
        return 0;
    },

    "tiefling-monk-f": ({ x, y, L, C, h }) => {
        const horn = inPoly(x, y, [[100, 38], [120, 41], [132, 54], [126, 65], [118, 70], [108, 61], [96, 58], [87, 64], [83, 76], [85, 90], [92, 95], [97, 86], [100, 95], [93, 103], [82, 102], [72, 90], [69, 72], [72, 55], [84, 43]])
            || inPoly(x, y, [[168, 40], [180, 43], [184, 55], [178, 68], [172, 61], [170, 52], [162, 46]])
            || inPoly(x, y, [[191, 89], [190, 100], [180, 106], [171, 104], [171, 96], [183, 98]]);
        if (inBox(x, y, [124, 84, 168, 96]) && L > 0.55 && C > 0.06 && hueIn(h, 45, 110)) return ZONE.eyes;
        if (horn && L > 0.27 && C > 0.03 && hueIn(h, 10, 75)) return ZONE.horns;
        if (L > 0.27 && C > 0.042 && hueIn(h, 280, 335)) return ZONE.skin;
        if (inBox(x, y, [60, 20, 184, 150]) && L < 0.48 && C < 0.045 && (C < 0.012 || hueIn(h, 255, 340))) return ZONE.hair;
        if (y > 122 && L > 0.2 && C > 0.013 && hueIn(h, 185, 262)) return ZONE.cloth;
        return 0;
    },

    "dragonborn-cleric-f": ({ x, y, L, C, h }) => {
        const bg = hueIn(h, 0, 20) && C > 0.025 && L < 0.28;
        if (inBox(x, y, [130, 82, 176, 94]) && L > 0.4 && C > 0.1 && hueIn(h, 25, 100)) return ZONE.eyes;
        if (inAny(x, y, DRAGON_HORNS) && L > 0.2 && C < 0.05 && !bg) return ZONE.horns;
        if (inAny(x, y, DRAGON_HEAD) && L > 0.17 && C < 0.06 && !bg) return ZONE.skin;
        if (inAny(x, y, CLERIC_MAIL) && L > 0.2 && C < 0.022) return ZONE.armor;
        if (y > 122 && L > 0.18 && L < 0.65 && C > 0.009 && hueIn(h, 215, 305)) return ZONE.cloth;
        return 0;
    },

    "dragonborn-bard-m": ({ x, y, L, C, h }) => {
        const horn = inPoly(x, y, [[88, 34], [92, 45], [87, 57], [80, 69], [75, 63], [76, 52], [84, 44]])
            || inPoly(x, y, [[187, 35], [189, 45], [181, 56], [165, 63], [155, 68], [149, 80], [141, 73], [137, 60], [150, 52], [170, 48], [182, 43]]);
        if ((inBox(x, y, [84, 89, 93, 99]) || inBox(x, y, [114, 88, 127, 98])) && L > 0.45 && C > 0.125) return ZONE.eyes;
        if (horn && L > 0.25 && C > 0.015 && hueIn(h, 35, 105)) return ZONE.horns;
        if (y < 92 && L > 0.2 && L < 0.5 && C > 0.015 && hueIn(h, 325, 24)) return ZONE.cloth;              // sombrero
        const hat = inPoly(x, y, [[59, 82], [72, 91], [88, 88], [110, 77], [136, 64], [136, 28], [95, 33], [90, 55]]);
        const neck = inPoly(x, y, [[88, 130], [165, 125], [150, 150], [120, 172], [106, 168], [102, 148]]) || inBox(x, y, [114, 176, 124, 206]);
        if (!hat && (inBox(x, y, [79, 62, 184, 130]) || neck) && L > 0.24 && C > 0.035 && hueIn(h, 27, 90)) return ZONE.skin;
        if (y > 122 && L > 0.2 && C > 0.055 && hueIn(h, 345, 26)) return ZONE.cloth;                       // jubón
        return 0;
    },

    "dragonborn-barbarian-m": ({ x, y, L, C, h }) => {
        if (inBox(x, y, [130, 82, 176, 94]) && L > 0.45 && C > 0.14) return ZONE.eyes;
        if (inAny(x, y, DRAGON_HORNS) && L > 0.22 && C > 0.015 && hueIn(h, 30, 100)) return ZONE.horns;
        const axe = inPoly(x, y, [[36, 62], [54, 62], [80, 121], [64, 127], [48, 92]]);
        if (axe) return 0;
        if (inAny(x, y, DRAGON_HEAD) && L > 0.22 && C > 0.03 && hueIn(h, 25, 90)) return ZONE.skin;
        if (y > 120 && L > 0.27 && C > 0.06 && hueIn(h, 20, 80)) return ZONE.skin;                         // las correas de cuero tienen menos croma
        if (((inBox(x, y, [12, 122, 104, 190]) && !(x < 45 && y < 134)) || inBox(x, y, [168, 126, 228, 190])) && L > 0.3 && C < 0.028) return ZONE.cloth;   // pieles
        return 0;
    },

    "dragonborn-druid-m": ({ x, y, L, C, h }) => {
        if (inBox(x, y, [130, 82, 176, 94]) && L > 0.4 && C > 0.1 && hueIn(h, 20, 100)) return ZONE.eyes;
        if (inAny(x, y, DRAGON_HORNS) && L > 0.2 && C > 0.01 && C < 0.065 && hueIn(h, 60, 130)) return ZONE.horns;
        const neck = inPoly(x, y, [[96, 118], [172, 118], [166, 140], [159, 152], [146, 181], [139, 166], [117, 158], [102, 145]]);
        if ((inAny(x, y, DRAGON_HEAD) || neck) && L > 0.18 && C > 0.008 && hueIn(h, 50, 135)) return ZONE.skin;
        // Capucha y túnica verdes; las hojas, más vivas, se quedan como están
        if (y > 124 && L > 0.18 && L < 0.46 && C > 0.015 && C < 0.065 && hueIn(h, 84, 160)) return ZONE.cloth;
        return 0;
    },

    "dragonborn-fighter-f": ({ x, y, L, C, h }) => {
        const bg = hueIn(h, 0, 22) && C > 0.025 && L < 0.28;
        if (inBox(x, y, [130, 82, 176, 94]) && L > 0.4 && C > 0.1 && hueIn(h, 20, 100)) return ZONE.eyes;
        if (inAny(x, y, DRAGON_HORNS) && L > 0.2 && C < 0.06 && !bg) return ZONE.horns;
        const neck = inPoly(x, y, [[98, 118], [172, 118], [166, 138], [156, 148], [150, 163], [141, 161], [134, 152], [120, 144], [98, 133]]);
        if ((inAny(x, y, DRAGON_HEAD) || neck) && L > 0.18 && C < 0.085 && !bg) return ZONE.skin;
        if (inPoly(x, y, [[37, 82], [48, 78], [71, 117], [60, 124]])) return 0;                            // empuñadura de cuero
        if ((y > 132 || x < 82) && L > 0.22 && C < 0.034 && !bg) return ZONE.armor;                         // placas, malla y espada
        return 0;
    }
};
