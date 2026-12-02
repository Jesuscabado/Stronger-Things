// Personaje de ejemplo con todos los datos que viajan en la hoja
const spell = (name, level, prepared = false) => ({ spell: { name, level }, prepared });

export const sampleCharacter = () => ({
    name: "Thalindra Ñandú",
    charClass: "Wizard", race: "Half-Elf", alignment: "Chaotic Good", background: "Sage",
    level: 5, experiencePoints: 6500, inspiration: true,
    gold: 120, silver: 35, copper: 8,
    user: { username: "jesus" },
    abilityScores: { strength: 8, dexterity: 16, constitution: 14, intelligence: 18, wisdom: 12, charisma: 10 },
    hitPoints: { current: 24, max: 31, temporary: 5 },
    combatStats: {
        armorClass: 14, initiative: 2, speed: 35,
        hitDice: { total: 5, type: "d6", used: 2 },
        deathSaves: { successes: 2, failures: 1 },
        proficiencyBonusOverride: null, passivePerceptionOverride: 19, passivePerceptionBonus: 0
    },
    proficiencies: {
        savingThrows: { strength: false, dexterity: false, constitution: false, intelligence: true, wisdom: true, charisma: false },
        skills: { arcana: true, history: true, perception: true, sleightOfHand: true },
        languages: ["Común", "Élfico"],
        other: ["Dagas", "Armaduras ligeras, medias"]
    },
    personality: {
        traits: "Curiosa.\nHabla sola.", ideals: "Saber", bonds: "Mi grimorio", flaws: "Orgullo",
        backstory: "Criada en una biblioteca élfica…", appearance: "Pelo plateado", allies: "Gremio de magos",
        treasure: "Gema de 500 po", featuresAndTraits: "Recuperación arcana"
    },
    physical: { age: "142", height: "1,70 m", weight: "58 kg", eyes: "Verdes", skin: "Clara", hair: "Plateado" },
    spellcasting: {
        ability: "intelligence", saveDC: 15, attackBonus: 7,
        spellSlots: Object.fromEntries(Array.from({ length: 9 }, (_, i) =>
            [`level${i + 1}`, { total: i < 3 ? 4 - i : 0, used: i === 0 ? 1 : 0 }])),
        spellsKnown: [spell("Luz", 0), spell("Mano de mago", 0), spell("Proyectil mágico", 1, true), spell("Escudo", 1, true), spell("Bola de fuego", 3, true)]
    },
    inventory: [
        { baseObject: { name: "Bastón", stats: { damage: "1d6", damageType: "contundente", properties: [] } }, equipped: true, quantity: 1, customName: "Vara de Thal" },
        { baseObject: { name: "Daga", stats: { damage: "1d4", damageType: "perforante", properties: ["sutileza", "arrojadiza"] } }, equipped: true, quantity: 2 },
        { baseObject: { name: "Poción de curación", stats: {} }, quantity: 3 }
    ]
});

export const hasTemplate = async () => {
    const { access } = await import("node:fs/promises");
    const { TEMPLATE_PATH } = await import("../../src/services/pdfSheet/exportSheet.js");
    return access(TEMPLATE_PATH).then(() => true, () => false);
};
