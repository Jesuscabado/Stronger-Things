import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { parseSheet, resolveDerived } from "../../src/services/pdfSheet/importSheet.js";
import { itemAliases } from "../../src/services/pdfSheet/officialSheet.js";
import { keepUnmatched } from "../../src/services/pdfSheet/importService.js";

// Formulario sintético con los nombres de campo de la hoja oficial (incluidos sus espacios sobrantes)
const build = async (texts, checked = []) => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    const form = doc.getForm();
    const base = { CharacterName: "", ClassLevel: "", STR: "", ProficienciesLang: "" };
    for (const [name, value] of Object.entries({ ...base, ...texts })) {
        const f = form.createTextField(name);
        if (/Equipment|Proficiencies/.test(name)) f.enableMultiline();
        f.setText(value);
        f.addToPage(page);
    }
    for (const n of new Set([11, ...checked.map(c => c[0])])) {
        const box = form.createCheckBox(`Check Box ${n}`);
        box.addToPage(page);
        if (checked.some(c => c[0] === n)) box.check();
    }
    return Buffer.from(await doc.save());
};

const sheet = () => build({
    CharacterName: "Mira", ClassLevel: "Wizard 5", "Race ": "High Elf", Alignment: "CG", XP: "6,500",
    STR: "8", DEX: "+2", "DEXmod ": "14", INT: "17", HPMax: "27", Speed: "30 ft", AC: "12 (mage armor)",
    Equipment: "2x Dagger, Backpack\nRope of Nonsense", "Wpn Name": "Longsword",
    ProficienciesLang: "Languages: Common, Elvish\nDaggers, darts", EP: "4", PP: "1", GP: "20",
    "Spells 1014": "Fire Bolt", "Spells 1015": "Shield", "SlotsTotal 19": "4", "SlotsRemaining 19": "1",
    "SpellcastingAbility 2": "INT"
}, [[251], [19], [25]]);

describe("hoja rellenable oficial (en inglés)", () => {
    it("traduce identidad, atributos y combate", async () => {
        const parsed = await parseSheet(await sheet());
        const d = resolveDerived(parsed);
        expect(parsed.source).toBe("official");
        expect(d).toMatchObject({
            name: "Mira", charClass: "Wizard", level: 5, race: "Elf", alignment: "Chaotic Good",
            experiencePoints: 6500, silver: 20, gold: 30
        });
        expect(d.abilityScores).toMatchObject({ strength: 8, dexterity: 14, intelligence: 17 });
        expect(d.hitPoints.max).toBe(27);
        expect(d.combatStats).toMatchObject({ speed: 30, armorClass: 12 });
        expect(d.proficiencies.savingThrows.constitution).toBe(true);
        expect(d.proficiencies.skills.arcana).toBe(true);
        expect(d.proficiencies.languages).toEqual(["Common", "Elvish"]);
        expect(d.spellcasting.ability).toBe("intelligence");
        expect(d.spellcasting.spellSlots.level1).toEqual({ total: 4, used: 1 });
    });

    it("lee equipo, armas y conjuros preparados", async () => {
        const parsed = await parseSheet(await sheet());
        expect(parsed.inventory.map(i => [i.quantity, i.name])).toEqual(
            expect.arrayContaining([[2, "Dagger"], [1, "Backpack"], [1, "Longsword"], [1, "Rope of Nonsense"]]));
        expect(parsed.spells).toEqual([
            { name: "Fire Bolt", level: 0, prepared: false },
            { name: "Shield", level: 1, prepared: true }
        ]);
    });

    it("busca los objetos en inglés, en singular y traducidos", () => {
        expect(itemAliases("Daggers")).toEqual(expect.arrayContaining(["Dagger", "Daga"]));
        expect(itemAliases("Longsword")).toContain("Espada larga");
    });

    it("anota lo que no está en el catálogo en lugar de perderlo", async () => {
        const parsed = await parseSheet(await sheet());
        keepUnmatched(parsed, {
            inventory: [{ name: "Rope of Nonsense", quantity: 1, matched: false }],
            spells: [{ name: "Shield", level: 1, matched: false }]
        });
        expect(parsed.data.personality.treasure).toContain("1 x Rope of Nonsense");
        expect(parsed.data.personality.featuresAndTraits).toContain("Shield (nivel 1)");
    });

    it("multiclase: clase principal y nivel total; casillas vacías no borran datos", async () => {
        const parsed = await parseSheet(await build({ CharacterName: "Bor", ClassLevel: "Warlock 2 / Paladin 3" }));
        expect(parsed.data).toMatchObject({ charClass: "Paladin", level: 5 });
        expect(parsed.data.personality).toBeUndefined();
        expect(parsed.warnings.join(" ")).toMatch(/Multiclase/);
    });
});
