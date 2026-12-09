import mongoose from "mongoose";

// ─── Sub-esquemas ─────────────────────────────────────────────────────────────

const gridSchema = new mongoose.Schema(
    {
        cols:     { type: Number, default: 30 },
        rows:     { type: Number, default: 20 },
        cellSize: { type: Number, default: 32 }
    },
    { _id: false }
);

// Segmento de pared entre dos celdas: from/to son [col, row]
const wallSchema = new mongoose.Schema(
    {
        from: { type: [Number], required: true },
        to:   { type: [Number], required: true }
    },
    { _id: false }
);

const hpSchema = new mongoose.Schema(
    {
        current: { type: Number },
        max:     { type: Number }
    },
    { _id: false }
);

// Token: ficha sobre el mapa (PC, monstruo, NPC u objeto)
const tokenSchema = new mongoose.Schema(
    {
        id:        { type: String, required: true },          // UUID generado en cliente
        kind:      { type: String, enum: ["pc", "monster", "npc", "object"], required: true },
        name:      { type: String, required: true, trim: true },
        x:         { type: Number, required: true },          // posición en celdas (decimal OK)
        y:         { type: Number, required: true },
        color:     { type: String, default: "#daa520" },
        monster:   { type: mongoose.Schema.Types.ObjectId, ref: "Monster" },
        character: { type: mongoose.Schema.Types.ObjectId, ref: "Character" },
        object:    { type: mongoose.Schema.Types.ObjectId, ref: "BaseObject" },
        hp:        { type: hpSchema },
        tokenImg:  { type: String, default: "" },
        notes:     { type: String, default: "" }
    },
    { _id: false }
);

// Decoración sobre el suelo (árboles, muebles…). x/y: casilla de la base
const propSchema = new mongoose.Schema(
    {
        id:     { type: String, required: true },
        asset:  { type: String, required: true },           // id en el catálogo de assets
        x:      { type: Number, required: true },
        y:      { type: Number, required: true },
        flip:   { type: Boolean, default: false },
        rot:    { type: Number, enum: [0, 90, 180, 270], default: 0 },
        blocks: { type: Boolean, default: true },
        bw:     { type: Number, default: 1 },               // casillas que ocupa
        bh:     { type: Number, default: 1 }
    },
    { _id: false }
);

// Pantalla para la que se hizo el mapa (ver client/src/utils/mapDisplay.js)
const displaySchema = new mongoose.Schema(
    {
        mode:     { type: String, enum: ["screen", "mini"] },
        width:    { type: Number, min: 320, max: 8192 },
        height:   { type: Number, min: 240, max: 8192 },
        cellRows: { type: Number, min: 5,   max: 48 },     // screen: casillas de alto
        diagonal: { type: Number, min: 10,  max: 150 }     // mini: pulgadas de la pantalla
    },
    { _id: false }
);

const aiMetaSchema = new mongoose.Schema(
    {
        prompt: { type: String, default: "" },
        style:  { type: String, default: "" }
    },
    { _id: false }
);

// ─── Mapa ─────────────────────────────────────────────────────────────────────

const mapSchema = new mongoose.Schema(
    {
        dm: {
            type:     mongoose.Schema.Types.ObjectId,
            ref:      "User",
            required: true
        },
        session: {
            type: mongoose.Schema.Types.ObjectId,
            ref:  "Session"
            // opcional — un mapa puede existir sin sesión asociada
        },
        name:        { type: String, required: true, trim: true },
        description: { type: String, default: "" },
        grid:        { type: gridSchema, default: () => ({}) },
        // Matriz terrain[col][row] = tileId (ej. "floor-stone").
        // Se almacena como Array genérico para soportar arrays anidados.
        terrain:     { type: Array, default: [] },
        // Giro de las casillas de terreno que no están derechas: { "col,fila": 90 | 180 | 270 }
        tileRot:     { type: mongoose.Schema.Types.Mixed, default: {} },
        walls:       [wallSchema],
        tokens:      [tokenSchema],
        props:       [propSchema],
        display:     { type: displaySchema },
        aiMeta:      { type: aiMetaSchema, default: () => ({}) }
    },
    { timestamps: true }
);

export default mongoose.model("Map", mapSchema);
