import PORTRAITS from "../data/portraits.json";

export { PORTRAITS };

/** La máscara guarda la zona de cada píxel en el canal rojo: zona × MASK_STEP (se ve a simple vista). */
export const MASK_STEP = 32;

const base = `${import.meta.env.BASE_URL}retratos/`;
export const portraitUrl = (id) => `${base}${id}.png`;
export const maskUrl = (id) => `${base}${id}.mask.png`;

/** Píxeles de una imagen como ImageData (null si no existe). */
export const loadImageData = (url) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
    };
    img.onerror = () => resolve(null);
    img.src = url;
});

/** Retrato y su máscara: { width, height, rgba, mask (Uint8Array con la zona de cada píxel) } */
export const loadPortrait = async (id) => {
    const [image, maskImage] = await Promise.all([loadImageData(portraitUrl(id)), loadImageData(maskUrl(id))]);
    if (!image) return null;
    const mask = new Uint8Array(image.width * image.height);
    if (maskImage && maskImage.width === image.width) {
        for (let i = 0; i < mask.length; i++) mask[i] = Math.round(maskImage.data[i * 4] / MASK_STEP);
    }
    return { width: image.width, height: image.height, rgba: image.data, mask };
};

/** Retratos ordenados por parecido con el personaje: raza y clase, raza, clase, resto. */
export const rankPortraits = (character, list = PORTRAITS) => {
    const score = (p) => (p.race === character?.race ? 2 : 0) + (p.charClass === character?.charClass ? 1 : 0);
    return [...list].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
};
