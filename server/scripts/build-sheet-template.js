/**
 * Genera la hoja rellenable (dnd5e-sheet.pdf) añadiendo campos AcroForm a la
 * hoja en blanco en español.
 *
 * Uso, desde server/:  node scripts/build-sheet-template.js [entrada] [salida]
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, TextAlignment, rgb } from "pdf-lib";
import layout, { PX_PER_PAGE_WIDTH } from "../src/services/pdfSheet/templateLayout.js";
import { dotAppearance } from "../src/services/pdfSheet/checkboxAppearance.js";

const asset = (name) => fileURLToPath(new URL(`../assets/sheets/${name}`, import.meta.url));
const input = process.argv[2] || asset("dnd_blankcharactersheet_es.pdf");
const output = process.argv[3] || asset("dnd5e-sheet.pdf");

const bytes = await readFile(input).catch(() => {
    console.error(`No se encuentra la hoja en blanco: ${input}`);
    process.exit(1);
});

const pdf = await PDFDocument.load(bytes);
const form = pdf.getForm();
if (form.getFields().length) {
    console.error("El PDF de entrada ya tiene campos: usa la hoja en blanco.");
    process.exit(1);
}
const font = await pdf.embedFont(StandardFonts.Helvetica);
const pages = pdf.getPages();
const created = new Map();

for (const f of layout) {
    const page = pages[f.page - 1];
    const { width, height } = page.getSize();
    const scale = width / PX_PER_PAGE_WIDTH;
    const box = {
        x: f.x * scale,
        y: height - (f.y + f.h) * scale,
        width: f.w * scale,
        height: f.h * scale,
        // Sin fondo (salvo `opaque`) ni borde: se ve el dibujo original de la hoja
        backgroundColor: f.opaque ? rgb(1, 1, 1) : undefined,
        borderColor: undefined,
        borderWidth: 0,
        textColor: rgb(0.08, 0.06, 0.05)
    };

    if (f.type === "checkbox") {
        const field = form.createCheckBox(f.name);
        field.addToPage(page, box);
        field.updateAppearances(dotAppearance);
        continue;
    }

    // Un mismo nombre en dos páginas (p. ej. "nombre") comparte valor
    let field = created.get(f.name);
    const isNew = !field;
    if (isNew) {
        field = form.createTextField(f.name);
        if (f.multiline) field.enableMultiline();
        if (f.align === "center") field.setAlignment(TextAlignment.Center);
        created.set(f.name, field);
    }
    field.addToPage(page, { ...box, font });
    if (isNew) field.setFontSize(f.size ?? 10);
}

form.updateFieldAppearances(font);
await writeFile(output, await pdf.save());
console.log(`Plantilla creada: ${output} (${form.getFields().length} campos)`);
