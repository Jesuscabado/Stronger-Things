// Estilos visuales disponibles. "" = clásico (el de siempre).
// Los colores son solo para la vista previa del selector en "Mi cuenta".
export const STYLE_STORAGE_KEY = "strongerthings-estilo";

export const UI_STYLES = [
    { id: "", name: "Clásico", desc: "Pergamino y pixel art, como siempre.",
      colors: ["#f4e8d0", "#b8860b", "#8b0000", "#3d2817"] },
    { id: "manuscrito", name: "Manuscrito", desc: "Libro iluminado: vitela, lapislázuli y oro.",
      colors: ["#f2e8cf", "#1c3668", "#a4262c", "#cf9d2e"] },
    { id: "castillo", name: "Castillo", desc: "Piedra, hierro y heráldica.",
      colors: ["#d8d3c6", "#2a2d33", "#8a1c14", "#c79a21"] },
    { id: "taberna", name: "Taberna", desc: "Madera, cuero cosido y latón.",
      colors: ["#e3cca0", "#5b3a22", "#8e2a1d", "#d09a35"] },
    { id: "psone", name: "PSone", desc: "Menús de PlayStation 1: azul marino y blanco.",
      colors: ["#0d2289", "#06093b", "#c6c6c6", "#f4f251"] }
];

export const UI_STYLE_IDS = UI_STYLES.map(s => s.id);
