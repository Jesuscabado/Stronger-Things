/**
 * Posición de cada campo sobre la hoja en blanco en español.
 *
 * Las coordenadas x/y/ancho/alto están medidas sobre la página renderizada a
 * 100 ppp (865 px de ancho), con el origen arriba a la izquierda. El script
 * build-sheet-template.js las convierte a puntos PDF.
 * Las líneas de conjuros y habilidades se dan en puntos (propiedad `lineY`).
 */
import { ABILITIES, SKILLS, SPELL_LINES, ATTACK_ROWS, DEATH_SAVES } from "./sheetNames.js";

export const PX_PER_PAGE_WIDTH = 865;

const fields = [];
const text = (page, name, x, y, w, h, opts = {}) => fields.push({ type: "text", page, name, x, y, w, h, ...opts });
const area = (page, name, x, y, w, h, opts = {}) => text(page, name, x, y, w, h, { multiline: true, size: 8, ...opts });
// Las casillas se definen por su centro
const check = (page, name, cx, cy, side = 10) =>
    fields.push({ type: "checkbox", page, name, x: cx - side / 2, y: cy - side / 2, w: side, h: side });
const center = { align: "center" };

/* ───────── Página 1 ───────── */

text(1, "nombre", 80, 92, 270, 28, { size: 14 });
text(1, "clase", 383, 83, 108, 19);
text(1, "nivel", 495, 83, 34, 19, center);
text(1, "trasfondo", 540, 83, 125, 19);
text(1, "jugador", 674, 83, 126, 19);
text(1, "raza", 383, 119, 146, 19);
text(1, "alineamiento", 540, 119, 125, 19);
text(1, "experiencia", 674, 119, 126, 19);

const ABILITY_Y = [247, 346, 446, 545, 645, 744];
ABILITIES.forEach(([, es], i) => {
    text(1, `${es}_modificador`, 66, ABILITY_Y[i] - 15, 46, 30, { ...center, size: 16 });
    text(1, `${es}_puntuacion`, 77, ABILITY_Y[i] + 22, 25, 17, { ...center, size: 9 });
});

check(1, "inspiracion", 158, 208, 18);
text(1, "bono_competencia", 146, 249, 29, 21, { ...center, size: 11 });
text(1, "percepcion_pasiva", 56, 835, 29, 21, { ...center, size: 11 });

const SAVE_Y = [306, 325, 344, 363, 381, 401];
ABILITIES.forEach(([, es], i) => {
    check(1, `salvacion_${es}_competente`, 153.5, SAVE_Y[i], 10);
    text(1, `salvacion_${es}`, 165, SAVE_Y[i] - 8, 23, 13, { ...center, size: 8 });
});

// Línea impresa de cada habilidad, en puntos
const SKILL_LINE_Y = [339.8, 353.2, 367, 380.5, 393.8, 407.2, 421, 434.5, 448, 461.5, 475, 488.5, 502, 515, 528.5, 542.2, 555.5, 569];
SKILLS.forEach(([, es], i) => {
    const y = SKILL_LINE_Y[i] / 0.7195;
    check(1, `habilidad_${es}_competente`, 153.5, y - 5, 10);
    text(1, `habilidad_${es}`, 165, y - 12, 23, 12, { ...center, size: 8 });
});

text(1, "clase_armadura", 333, 232, 42, 28, { ...center, size: 15 });
text(1, "iniciativa", 404, 227, 54, 34, { ...center, size: 15 });
text(1, "velocidad", 486, 227, 54, 34, { ...center, size: 15 });
text(1, "pg_maximos", 437, 288, 102, 17, center);
text(1, "pg_actuales", 330, 309, 205, 38, { ...center, size: 20 });
text(1, "pg_temporales", 330, 379, 205, 40, { ...center, size: 20 });
text(1, "dados_golpe_total", 354, 455, 62, 15, center);
text(1, "dados_golpe_tipo", 328, 478, 44, 22, { ...center, size: 11 });
text(1, "dados_golpe_usados", 375, 478, 44, 22, { ...center, size: 11 });
for (let i = 0; i < DEATH_SAVES; i++) {
    check(1, `muerte_exito_${i + 1}`, 497 + i * 16.8, 466, 10);
    check(1, `muerte_fallo_${i + 1}`, 497 + i * 16.8, 487, 10);
}

const ATTACK_Y = [559, 587, 616];
for (let i = 0; i < ATTACK_ROWS; i++) {
    text(1, `ataque_${i + 1}_nombre`, 321, ATTACK_Y[i], 86, 20, { size: 8 });
    text(1, `ataque_${i + 1}_bonificador`, 415, ATTACK_Y[i], 41, 20, { ...center, size: 8 });
    text(1, `ataque_${i + 1}_dano`, 465, ATTACK_Y[i], 84, 20, { size: 8 });
}
area(1, "ataques_notas", 317, 645, 238, 150);

area(1, "rasgos_personalidad", 589, 205, 214, 66);
area(1, "ideales", 589, 302, 214, 47);
area(1, "vinculos", 589, 380, 214, 46);
area(1, "defectos", 589, 456, 214, 47);
area(1, "rasgos_atributos", 580, 550, 224, 505);

const COINS = ["cobre", "plata", "electro", "oro", "platino"];
const COIN_Y = [856, 892, 928.5, 964.5, 1001];
COINS.forEach((coin, i) => text(1, `monedas_${coin}`, 328, COIN_Y[i] - 10, 40, 20, { ...center, size: 10 }));
area(1, "equipo", 382, 838, 168, 220);

area(1, "idiomas", 55, 882, 235, 85);
area(1, "otras_competencias", 55, 972, 235, 85);

/* ───────── Página 2 ───────── */

text(2, "nombre", 80, 92, 270, 28, { size: 14 });
text(2, "edad", 377, 79, 148, 18);
text(2, "altura", 534, 79, 125, 18);
text(2, "peso", 668, 79, 132, 18);
text(2, "ojos", 377, 115, 148, 18);
text(2, "piel", 534, 115, 125, 18);
text(2, "pelo", 668, 115, 132, 18);

area(2, "apariencia", 54, 190, 233, 298);
area(2, "aliados", 315, 190, 243, 298);
text(2, "organizacion_nombre", 595, 218, 193, 20, center);
area(2, "historia", 52, 541, 238, 508);
area(2, "rasgos_adicionales", 315, 532, 497, 275);
area(2, "tesoro", 315, 848, 497, 200);

/* ───────── Página 3 ───────── */

text(3, "conjuros_clase", 80, 92, 270, 28, { size: 14 });
text(3, "conjuros_aptitud", 402, 87, 86, 27, { ...center, size: 10 });
text(3, "conjuros_cd", 544, 87, 86, 27, { ...center, size: 15 });
text(3, "conjuros_ataque", 686, 87, 86, 27, { ...center, size: 15 });

// Columna (0-2) y altura de la cabecera de cada nivel
const LEVEL_HEADER = [[0, 228], [0, 463], [0, 778], [1, 228], [1, 541], [1, 856], [2, 228], [2, 464], [2, 700], [2, 896]];
const COLUMN_X = [0, 262, 523];

// Líneas impresas de cada nivel, en puntos: primera y última
const SPELL_LINE_RANGE = [
    [192.2, 290.5], [363.8, 531.5], [590.2, 758],
    [193.5, 361.8], [419.5, 587.2], [646.2, 758],
    [193.5, 305.8], [363.8, 475.8], [533.2, 617.2], [674.2, 758.2]
];

SPELL_LINES.forEach((count, level) => {
    const [column, headerY] = LEVEL_HEADER[level];
    const dx = COLUMN_X[column];
    if (level > 0) {
        text(3, `espacios_${level}_total`, 82 + dx, headerY - 11, 54, 22, { ...center, size: 11 });
        text(3, `espacios_${level}_gastados`, 154 + dx, headerY - 11, 126, 22, { ...center, size: 11 });
    }
    const [first, last] = SPELL_LINE_RANGE[level];
    for (let i = 0; i < count; i++) {
        const y = (first + (i * (last - first)) / (count - 1)) / 0.7195;
        if (level === 0) {
            text(3, `truco_${i + 1}`, 54 + dx, y - 15, 236, 15, { size: 8 });
        } else {
            check(3, `conjuro_${level}_${i + 1}_preparado`, 57.5 + dx, y - 6, 9);
            // La primera línea del nivel 1 lleva impreso el rótulo "NOMBRE DEL CONJURO": se tapa con fondo blanco
            const example = level === 1 && i === 0;
            text(3, `conjuro_${level}_${i + 1}`, 65 + dx, y - (example ? 14 : 15), 225, example ? 13 : 15, { size: 8, opaque: example });
        }
    }
});

export default fields;
