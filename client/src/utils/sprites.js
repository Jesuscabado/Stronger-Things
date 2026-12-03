/** Figuras de ficha: dibujos con fondo transparente, de los packs o de serie. */

export const isSprite = (src = "") => /\/(assets-privados|tiles\/tokens)\//.test(src);

const cache = new WeakMap();

/** Rectángulo realmente dibujado de una imagen cargada, para quitarle el aire. */
export const spriteBox = (image) => {
    if (cache.has(image)) return cache.get(image);
    const w = image.naturalWidth || image.width;
    const h = image.naturalHeight || image.height;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);
    let left = w, top = h, right = -1, bottom = -1;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] < 20) continue;
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
    }
    const box = right < 0
        ? { x: 0, y: 0, width: w, height: h }
        : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
    cache.set(image, box);
    return box;
};
