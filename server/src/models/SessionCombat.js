import mongoose from "mongoose";

// Estado del combate en curso de una sesión de campaña. Va aparte de Campaign
// para que no salga en las respuestas de la API (incluye datos de monstruos).
const sessionCombatSchema = new mongoose.Schema(
    {
        session: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
        state:   { type: mongoose.Schema.Types.Mixed, required: true }
    },
    { timestamps: true, minimize: false }
);

export default mongoose.model("SessionCombat", sessionCombatSchema);
