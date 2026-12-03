// ── Condiciones D&D 5e ───────────────────────────────────────────────────────

export const CONDITIONS = [
    { id: "blinded",       label: "Cegado",       icon: "🙈" },
    { id: "charmed",       label: "Hechizado",    icon: "💕" },
    { id: "deafened",      label: "Ensordecido",  icon: "🔇" },
    { id: "exhaustion",    label: "Agotado",      icon: "😓" },
    { id: "frightened",    label: "Asustado",     icon: "😱" },
    { id: "grappled",      label: "Agarrado",     icon: "🤜" },
    { id: "incapacitated", label: "Incapacitado", icon: "💤" },
    { id: "invisible",     label: "Invisible",    icon: "👻" },
    { id: "paralyzed",     label: "Paralizado",   icon: "⚡" },
    { id: "petrified",     label: "Petrificado",  icon: "🪨" },
    { id: "poisoned",      label: "Envenenado",   icon: "🤢" },
    { id: "prone",         label: "Derribado",    icon: "⬇️" },
    { id: "restrained",    label: "Restringido",  icon: "⛓️" },
    { id: "stunned",       label: "Aturdido",     icon: "😵" },
    { id: "unconscious",   label: "Inconsciente", icon: "💀" },
    { id: "concentration", label: "Concentración",icon: "🔮" },
];

export const conditionById = (id) => CONDITIONS.find(c => c.id === id);
