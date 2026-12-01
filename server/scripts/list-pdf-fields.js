/**
 * Lista los campos AcroForm de un PDF: nombre, tipo y valor actual.
 *
 * Uso, desde server/:  node scripts/list-pdf-fields.js [ruta.pdf] [--json]
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PDFDocument, PDFCheckBox, PDFTextField, PDFDropdown, PDFRadioGroup, PDFOptionList } from "pdf-lib";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const path = args.find(a => !a.startsWith("--"))
    || fileURLToPath(new URL("../assets/sheets/dnd5e-sheet.pdf", import.meta.url));

const bytes = await readFile(path).catch(() => {
    console.error(`No se encuentra el PDF: ${path}`);
    process.exit(1);
});
const form = (await PDFDocument.load(bytes)).getForm();

const describe = (field) => {
    if (field instanceof PDFTextField) return { tipo: "texto", valor: field.getText() ?? "" };
    if (field instanceof PDFCheckBox) return { tipo: "checkbox", valor: field.isChecked() };
    if (field instanceof PDFDropdown || field instanceof PDFOptionList) return { tipo: "lista", valor: field.getSelected() };
    if (field instanceof PDFRadioGroup) return { tipo: "radio", valor: field.getSelected() ?? "" };
    return { tipo: field.constructor.name, valor: "" };
};

const rows = form.getFields().map(f => ({ nombre: f.getName(), ...describe(f) }));

if (asJson) {
    console.log(JSON.stringify(rows, null, 2));
} else {
    for (const r of rows) console.log(`${r.nombre.padEnd(38)} ${r.tipo.padEnd(9)} ${JSON.stringify(r.valor)}`);
    console.log(`\n${rows.length} campos en ${path}`);
}
