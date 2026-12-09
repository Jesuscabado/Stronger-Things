/**
 * Plantillas de token guardadas en la pestaña "Creados" del editor de mapas.
 * Limpia lo que llega del cliente: solo pasan los campos que describen el
 * token (no su posición ni su id en un mapa concreto).
 */
export const TEMPLATE_KINDS = ["monster", "npc", "object"];

// Mismas imágenes que admite la figura de un personaje: packs importados o fichas de serie
const IMG_RE = /^$|^\/assets-privados\/[\w-]+\/ficha_[\w-]+\.png$|^\/tiles\/tokens\/[\p{L}\w-]+\.png$/u;
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const OBJECT_ID_RE = /^[0-9a-f]{24}$/i;

const idOf = (ref) => {
    const id = typeof ref === "object" && ref ? ref._id : ref;
    return typeof id === "string" && OBJECT_ID_RE.test(id) ? id : undefined;
};

const hpValue = (n) => {
    const v = Number(n);
    return Number.isFinite(v) && v >= 0 ? Math.min(Math.round(v), 9999) : undefined;
};

/** Devuelve { template } con los datos limpios, o { error } si no son válidos. */
export const sanitizeTemplate = (input = {}) => {
    const name = String(input.name ?? "").trim().slice(0, 60);
    if (!name) return { error: "El token necesita un nombre" };
    if (!TEMPLATE_KINDS.includes(input.kind)) return { error: "Tipo de token no válido" };

    const tokenImg = String(input.tokenImg ?? "");
    if (!IMG_RE.test(tokenImg)) return { error: "Imagen de token no válida" };

    const template = {
        name,
        kind: input.kind,
        color: COLOR_RE.test(input.color ?? "") ? input.color : "#6b4226",
        tokenImg,
        notes: String(input.notes ?? "").slice(0, 500)
    };
    const max = hpValue(input.hp?.max ?? input.hp?.current);
    if (max !== undefined) template.hp = { current: max, max };
    // El vínculo solo tiene sentido con su tipo: monstruo → bestiario, objeto → catálogo
    if (input.kind === "monster" && idOf(input.monster)) template.monster = idOf(input.monster);
    if (input.kind === "object" && idOf(input.object)) template.object = idOf(input.object);
    return { template };
};

/** Token listo para colocar en un mapa a partir de una plantilla. */
export const tokenFromTemplate = (template, { x, y, id }) => ({
    id,
    kind: template.kind,
    name: template.name,
    x, y,
    color: template.color,
    tokenImg: template.tokenImg || undefined,
    notes: template.notes ?? "",
    ...(template.hp ? { hp: { current: template.hp.max, max: template.hp.max } } : {}),
    ...(template.monster ? { monster: template.monster } : {}),
    ...(template.object ? { object: template.object } : {})
});
