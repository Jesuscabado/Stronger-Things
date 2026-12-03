import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { PDFDocument, PDFTextField } from "pdf-lib";
import { exportSheet } from "../../src/services/pdfSheet/exportSheet.js";
import { parseSheet, resolveDerived } from "../../src/services/pdfSheet/importSheet.js";
import { mappedFieldNames } from "../../src/services/pdfSheet/fieldMap.js";
import { sampleCharacter, hasTemplate } from "./sample.js";

// Necesitan la hoja rellenable (server/assets/sheets/dnd5e-sheet.pdf), que no está en el repositorio
const available = await hasTemplate();

describe.skipIf(!available)("ida y vuelta: personaje → PDF → personaje", () => {
    let pdf, parsed, data, warnings;
    const character = sampleCharacter();

    beforeAll(async () => {
        ({ pdf, warnings } = await exportSheet(character));
        parsed = await parseSheet(Buffer.from(pdf));
        data = resolveDerived(parsed, {});
    });

    it("exporta sin avisos", () => {
        expect(warnings).toEqual([]);
    });

    it("los campos importados coinciden con los exportados", () => {
        const c = character;
        expect(data).toMatchObject({
            name: c.name, charClass: "Wizard", race: "Half-Elf", alignment: "Chaotic Good", background: "Sage",
            level: 5, experiencePoints: 6500, inspiration: true,
            gold: 120, silver: 35, copper: 8,
            abilityScores: c.abilityScores,
            hitPoints: c.hitPoints,
            physical: c.physical,
            proficiencies: { languages: c.proficiencies.languages, other: c.proficiencies.other },
            spellcasting: { ability: "intelligence", saveDC: 15, attackBonus: 7 }
        });
        expect(data.personality).toMatchObject(c.personality);
        expect(data.combatStats).toMatchObject({
            armorClass: 14, speed: 35, initiative: 2,
            hitDice: { total: 5, type: "d6", used: 2 },
            deathSaves: { successes: 2, failures: 1 },
            passivePerceptionOverride: 19
        });
    });

    it("las competencias de salvaciones y habilidades se conservan", () => {
        expect(data.proficiencies.savingThrows).toMatchObject(character.proficiencies.savingThrows);
        for (const [skill, value] of Object.entries(data.proficiencies.skills)) {
            expect(value).toBe(!!character.proficiencies.skills[skill]);
        }
    });

    it("los valores calculados no se guardan como manuales", () => {
        expect(data.combatStats.proficiencyBonusOverride).toBeNull();
    });

    it("los espacios de conjuro se conservan", () => {
        for (const level of [1, 2, 3]) {
            expect(data.spellcasting.spellSlots[`level${level}`]).toEqual(character.spellcasting.spellSlots[`level${level}`]);
        }
    });

    it("el inventario viaja como líneas «cantidad x nombre»", () => {
        expect(parsed.inventory).toEqual([
            { name: "Bastón", quantity: 1, customName: "Vara de Thal" },
            { name: "Daga", quantity: 2 },
            { name: "Poción de curación", quantity: 3 }
        ]);
    });

    it("los conjuros conservan nivel y estado de preparado", () => {
        expect(parsed.spells).toEqual([
            { name: "Luz", level: 0, prepared: false },
            { name: "Mano de mago", level: 0, prepared: false },
            { name: "Proyectil mágico", level: 1, prepared: true },
            { name: "Escudo", level: 1, prepared: true },
            { name: "Bola de fuego", level: 3, prepared: true }
        ]);
    });

    it("no genera avisos ni campos desconocidos", () => {
        expect(parsed.warnings).toEqual([]);
        expect(parsed.ignored).toEqual([]);
    });

    it("el PDF exportado sigue siendo un formulario editable", async () => {
        const doc = await PDFDocument.load(pdf);
        const fields = doc.getForm().getFields();
        expect(fields.length).toBe(mappedFieldNames().length);
        // Ninguno de solo lectura
        expect(fields.every(f => !f.isReadOnly())).toBe(true);
        // Se puede cambiar un valor y volver a leerlo
        const gold = doc.getForm().getTextField("monedas_oro");
        gold.setText("999");
        const reread = await parseSheet(Buffer.from(await doc.save()));
        expect(reread.data.gold).toBe(999);
    });

    it("el texto con caracteres que la fuente no admite no rompe la exportación", async () => {
        const odd = sampleCharacter();
        odd.name = "Aurëlia 🔥 Ωmega";
        const { pdf: bytes } = await exportSheet(odd);
        const doc = await PDFDocument.load(bytes);
        const text = doc.getForm().getField("nombre");
        expect(text).toBeInstanceOf(PDFTextField);
        expect(text.getText()).toContain("Aur");
    });
});

describe.skipIf(!available)("exportación: límites de la hoja", () => {
    it("avisa de los conjuros que no caben", async () => {
        const c = sampleCharacter();
        c.spellcasting.spellsKnown = Array.from({ length: 10 }, (_, i) => ({ spell: { name: `Truco ${i}`, level: 0 }, prepared: false }));
        const { warnings } = await exportSheet(c);
        expect(warnings.join(" ")).toMatch(/2 trucos no caben/);
    });

    it("avisa de las armas equipadas que no caben en la tabla de ataques", async () => {
        const c = sampleCharacter();
        const weapon = { baseObject: { name: "Espada", stats: { damage: "1d8", damageType: "cortante" } }, equipped: true, quantity: 1 };
        c.inventory = [weapon, weapon, weapon, weapon, weapon];
        const { warnings } = await exportSheet(c);
        expect(warnings.join(" ")).toMatch(/2 arma/);
    });
});

describe.skipIf(!available)("la plantilla instalada es la hoja generada por el proyecto", () => {
    it("tiene todos los campos del mapeo", async () => {
        const { TEMPLATE_PATH } = await import("../../src/services/pdfSheet/exportSheet.js");
        const names = (await PDFDocument.load(await readFile(TEMPLATE_PATH))).getForm().getFields().map(f => f.getName()).sort();
        expect(names).toEqual([...mappedFieldNames()].sort());
    });
});
