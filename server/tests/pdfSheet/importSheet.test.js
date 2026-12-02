import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { exportSheet } from "../../src/services/pdfSheet/exportSheet.js";
import { parseSheet, resolveDerived, SheetImportError, normalizeName, parseNumber } from "../../src/services/pdfSheet/importSheet.js";
import { sampleCharacter, hasTemplate } from "./sample.js";

const available = await hasTemplate();
const rejects = async (buffer) => parseSheet(buffer).then(() => null, e => e);

describe("PDF que no es una hoja", () => {
    it("rechaza un archivo que no es PDF", async () => {
        const e = await rejects(Buffer.from("esto no es un pdf"));
        expect(e).toBeInstanceOf(SheetImportError);
        expect(e.status).toBe(400);
    });

    it("rechaza un PDF corrupto", async () => {
        const e = await rejects(Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(300, 7)]));
        expect(e).toBeInstanceOf(SheetImportError);
        expect(e.status).toBe(400);
    });

    it("rechaza un PDF sin los campos de la hoja con un mensaje claro", async () => {
        const doc = await PDFDocument.create();
        doc.addPage();
        const e = await rejects(Buffer.from(await doc.save()));
        expect(e.status).toBe(422);
        expect(e.message).toMatch(/no es una hoja de StrongerThings/);
    });

    it("rechaza un formulario ajeno con unos pocos campos suyos", async () => {
        const doc = await PDFDocument.create();
        const page = doc.addPage();
        const form = doc.getForm();
        for (const name of ["nombre", "clase", "nivel"]) form.createTextField(name).addToPage(page);
        const e = await rejects(Buffer.from(await doc.save()));
        expect(e.status).toBe(422);
    });
});

describe.skipIf(!available)("validación de los valores del PDF", () => {
    const edit = async (mutate) => {
        const { pdf } = await exportSheet(sampleCharacter());
        const doc = await PDFDocument.load(pdf);
        mutate(doc.getForm());
        return parseSheet(Buffer.from(await doc.save()));
    };

    it("ajusta los números fuera de rango y avisa", async () => {
        const p = await edit(f => {
            f.getTextField("nivel").setText("25");
            f.getTextField("fuerza_puntuacion").setText("-4");
            f.getTextField("pg_maximos").setText("999999");
        });
        expect(p.data.level).toBe(20);
        expect(p.data.abilityScores.strength).toBe(1);
        expect(p.data.hitPoints.max).toBe(9999);
        expect(p.warnings.length).toBeGreaterThanOrEqual(3);
    });

    it("ignora lo que no es un número, pero deja los demás campos", async () => {
        const p = await edit(f => f.getTextField("monedas_plata").setText("muchas"));
        expect(p.data.silver).toBeUndefined();
        expect(p.data.gold).toBe(120);
        expect(p.warnings.join(" ")).toMatch(/muchas/);
    });

    it("acepta el signo más explícito y un valor manual de competencia", async () => {
        const p = await edit(f => { f.getTextField("conjuros_ataque").setText("-2"); f.getTextField("bono_competencia").setText("+5"); });
        expect(p.data.spellcasting.attackBonus).toBe(-2);
        expect(resolveDerived(p, {}).combatStats.proficiencyBonusOverride).toBe(5);
    });

    it("reconoce las etiquetas en español, con o sin acentos y mayúsculas", async () => {
        const p = await edit(f => {
            f.getTextField("clase").setText("PÍCARO");
            f.getTextField("raza").setText("semielfo");
            f.getTextField("alineamiento").setText("Caotico Bueno");
        });
        expect(p.data).toMatchObject({ charClass: "Rogue", race: "Half-Elf", alignment: "Chaotic Good" });
    });

    it("no importa valores de enum desconocidos y avisa", async () => {
        const p = await edit(f => { f.getTextField("clase").setText("Pirata"); f.getTextField("raza").setText("Marciano"); });
        expect(p.data.charClass).toBeUndefined();
        expect(p.data.race).toBeUndefined();
        expect(p.warnings.join(" ")).toMatch(/Pirata/);
    });

    it("solo admite aptitudes mágicas de Inteligencia, Sabiduría o Carisma", async () => {
        const p = await edit(f => f.getTextField("conjuros_aptitud").setText("Fuerza"));
        expect(p.data.spellcasting.ability).toBeUndefined();
    });

    it("recorta los textos largos y normaliza espacios y saltos de línea", async () => {
        const p = await edit(f => {
            f.getTextField("rasgos_personalidad").setText("x".repeat(7000));
            f.getTextField("nombre").setText("  Ana    la   Brava  ");
            f.getTextField("ideales").setText("uno  \n   dos");
        });
        expect(p.data.personality.traits).toHaveLength(5000);
        expect(p.data.name).toBe("Ana la Brava");
        expect(p.data.personality.ideals).toBe("uno\ndos");
    });

    it("limita las listas y elimina duplicados", async () => {
        const p = await edit(f => f.getTextField("idiomas").setText(
            [...Array.from({ length: 80 }, (_, i) => `Lengua ${i}`), "Lengua 0"].join("\n")));
        expect(p.data.proficiencies.languages).toHaveLength(50);
    });

    it("los valores de iniciativa y percepción pasiva dependen de las características importadas", async () => {
        const p = await edit(f => {
            f.getTextField("destreza_puntuacion").setText("20"); // mod +5
            f.getTextField("iniciativa").setText("+7");
            f.getTextField("percepcion_pasiva").setText("14");   // 10 + Sab 1 + comp. 3 = 14 → automático
        });
        const data = resolveDerived(p, {});
        expect(data.combatStats.initiative).toBe(2);
        expect(data.combatStats.passivePerceptionOverride).toBeNull();
    });

    it("al sobrescribir usa las características del personaje existente si la hoja no las trae", async () => {
        const p = await edit(f => f.getTextField("iniciativa").setText("+4"));
        const base = { abilityScores: { dexterity: 12 } };            // mod +1
        const { abilityScores, ...withoutScores } = p.data;
        const data = resolveDerived({ ...p, data: withoutScores }, base);
        expect(data.combatStats.initiative).toBe(3);
    });

    it("los textos con etiquetas HTML se guardan como texto, sin interpretarse", async () => {
        const p = await edit(f => f.getTextField("ideales").setText("<img src=x onerror=alert(1)>"));
        expect(p.data.personality.ideals).toBe("<img src=x onerror=alert(1)>");
    });
});

describe("normalizeName", () => {
    it("ignora acentos, mayúsculas y espacios repetidos", () => {
        expect(normalizeName("  Poción   de CURACIÓN ")).toBe("pocion de curacion");
    });
});

describe("parseNumber", () => {
    it.each([["+3", 3], ["-1", -1], ["\u22121", -1], [" 12 ", 12], ["3.9", 3], ["0", 0]])("«%s» → %i", (text, expected) => {
        expect(parseNumber(text)).toBe(expected);
    });

    it.each(["", "abc", "1,5", "3 4", "+-2", "1e3", "NaN"])("«%s» no es un número", (text) => {
        expect(parseNumber(text)).toBeNull();
    });
});
