import { describe, expect, it } from "vitest";
import layout from "../../src/services/pdfSheet/templateLayout.js";
import { mappedFieldNames, FIELD_MAP } from "../../src/services/pdfSheet/fieldMap.js";

// No necesitan el PDF: comprueban que plantilla y mapeo describen los mismos campos
describe("plantilla y mapeo", () => {
    const layoutNames = [...new Set(layout.map(f => f.name))];
    const mapped = mappedFieldNames();

    it("el mapeo no repite campos", () => {
        expect(new Set(mapped).size).toBe(mapped.length);
    });

    it("todos los campos de la plantilla están en el mapeo", () => {
        expect(layoutNames.filter(n => !mapped.includes(n))).toEqual([]);
    });

    it("todos los campos del mapeo existen en la plantilla", () => {
        expect(mapped.filter(n => !layoutNames.includes(n))).toEqual([]);
    });

    it("cada campo editable tiene dirección y tipo conocidos", () => {
        for (const e of FIELD_MAP) {
            expect(["both", "export", "check"]).toContain(e.direction);
            expect(["text", "int", "signed", "bool", "enum", "list", "dots"]).toContain(e.type);
        }
    });
});
