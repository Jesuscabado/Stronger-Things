/** Lo justo de PNG (RGBA de 8 bits sin entrelazar) para recortar hojas de sprites. */
import { crc32, deflateSync, inflateSync } from "node:zlib";

export const SOLID = 200; // por debajo es sombra o borde suavizado

export const pngSize = (buffer) => ({ w: buffer.readUInt32BE(16), h: buffer.readUInt32BE(20) });

/** → { w, h, data } o null si es de otro tipo de PNG. */
export const decodePng = (buffer) => {
    if (buffer[24] !== 8 || buffer[25] !== 6 || buffer[28] !== 0) return null;
    const { w, h } = pngSize(buffer);
    const chunks = [];
    for (let at = 8; at < buffer.length;) {
        const length = buffer.readUInt32BE(at);
        if (buffer.toString("ascii", at + 4, at + 8) === "IDAT") chunks.push(buffer.subarray(at + 8, at + 8 + length));
        at += length + 12;
    }
    const raw = inflateSync(Buffer.concat(chunks));
    const stride = w * 4;
    const data = Buffer.alloc(stride * h);
    for (let y = 0; y < h; y++) {
        const filter = raw[y * (stride + 1)];
        for (let i = 0; i < stride; i++) {
            const left = i >= 4 ? data[y * stride + i - 4] : 0;
            const up = y ? data[(y - 1) * stride + i] : 0;
            const corner = y && i >= 4 ? data[(y - 1) * stride + i - 4] : 0;
            const p = left + up - corner;
            const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
            const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
            const add = [0, left, up, (left + up) >> 1, paeth][filter];
            data[y * stride + i] = (raw[y * (stride + 1) + 1 + i] + add) & 255;
        }
    }
    return { w, h, data };
};

const chunk = (type, body) => {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(body.length);
    const payload = Buffer.concat([Buffer.from(type, "ascii"), body]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(payload));
    return Buffer.concat([head, payload, crc]);
};

export const encodePng = ({ w, h, data }) => {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(w, 0);
    header.writeUInt32BE(h, 4);
    header.set([8, 6, 0, 0, 0], 8);
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) data.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
};

export const crop = (image, x, y, w, h) => {
    const data = Buffer.alloc(w * h * 4);
    for (let row = 0; row < h && y + row < image.h; row++) {
        const from = ((y + row) * image.w + x) * 4;
        image.data.copy(data, row * w * 4, from, from + Math.min(w, image.w - x) * 4);
    }
    return { w, h, data };
};

/** Ampliación sin suavizado. */
export const resize = (image, w, h) => {
    const data = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const from = (Math.floor(y * image.h / h) * image.w + Math.floor(x * image.w / w)) * 4;
            image.data.copy(data, (y * w + x) * 4, from, from + 4);
        }
    }
    return { w, h, data };
};

/** Dibuja `image` sobre `target` en (x, y) mezclando la transparencia. */
export const blit = (target, image, x, y) => {
    for (let row = 0; row < image.h; row++) {
        for (let col = 0; col < image.w; col++) {
            const tx = x + col;
            const ty = y + row;
            if (tx < 0 || ty < 0 || tx >= target.w || ty >= target.h) continue;
            const from = (row * image.w + col) * 4;
            const to = (ty * target.w + tx) * 4;
            const alpha = image.data[from + 3] / 255;
            for (let i = 0; i < 3; i++) target.data[to + i] = Math.round(image.data[from + i] * alpha + target.data[to + i] * (1 - alpha));
            target.data[to + 3] = Math.max(target.data[to + 3], image.data[from + 3]);
        }
    }
    return target;
};

/** Caja de los píxeles con opacidad >= min; null si no hay ninguno. */
export const bounds = (image, min = SOLID) => {
    let box = null;
    for (let y = 0; y < image.h; y++) {
        for (let x = 0; x < image.w; x++) {
            if (image.data[(y * image.w + x) * 4 + 3] < min) continue;
            box ??= { minX: x, maxX: x, minY: y, maxY: y };
            box.minX = Math.min(box.minX, x);
            box.maxX = Math.max(box.maxX, x);
            box.maxY = y;
        }
    }
    return box;
};

export const trim = (image) => {
    const box = bounds(image, 1);
    return box ? crop(image, box.minX, box.minY, box.maxX - box.minX + 1, box.maxY - box.minY + 1) : image;
};
