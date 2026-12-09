import mongoose from "mongoose";
import { TEMPLATE_KINDS } from "../shared/tokenTemplate.js";

// Token guardado para reutilizarlo en cualquier mapa (pestaña "Creados" del editor).
// La biblioteca es común: la ven todos los que tienen acceso a los mapas.
const tokenTemplateSchema = new mongoose.Schema(
    {
        name:      { type: String, required: true, trim: true, maxlength: 60 },
        kind:      { type: String, enum: TEMPLATE_KINDS, required: true },
        color:     { type: String, default: "#6b4226" },
        tokenImg:  { type: String, default: "" },
        hp:        { current: Number, max: Number },
        monster:   { type: mongoose.Schema.Types.ObjectId, ref: "Monster" },
        object:    { type: mongoose.Schema.Types.ObjectId, ref: "BaseObject" },
        notes:     { type: String, default: "" },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
    },
    { timestamps: true }
);

export default mongoose.model("TokenTemplate", tokenTemplateSchema);
