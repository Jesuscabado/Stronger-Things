import { useEffect, useState } from "react";
import { Group, Circle, Line, Rect, Shape, Image as KonvaImage } from "react-konva";
import { PIXEL_ART, PIXEL_TONES, tokenLook } from "../../utils/tokenIcons.js";

const BORDERS = { pc: "#f1cf6b", monster: "#0b0910", npc: "#d8e3ea", object: "#cfc6b4" };

function useRemoteImage(src) {
    const [image, setImage] = useState(null);
    useEffect(() => {
        setImage(null);
        if (!src) return;
        const img = new window.Image();
        img.onload = () => setImage(img);
        img.src = src;
        return () => { img.onload = null; };
    }, [src]);
    return image;
}

const octagon = (s, m) => {
    const a = s * 0.29, b = s - a;
    return [a, m, b, m, s - m, a, s - m, b, b, s - m, a, s - m, m, b, m, a];
};

function Outline({ shape, size, ...props }) {
    const c = size / 2, m = 2;
    if (shape === "pc") return <Circle x={c} y={c} radius={c - m} {...props} />;
    if (shape === "monster") return <Line points={octagon(size, m)} closed {...props} />;
    if (shape === "npc") return <Line points={[c, 0, size, c, c, size, 0, c]} closed {...props} />;
    return <Rect x={m} y={m} width={size - 2 * m} height={size - 2 * m} dash={[size / 9, size / 14]} {...props} />;
}

/**
 * Dibujo de una ficha. La forma dice qué es; dentro va, por este orden, la
 * imagen elegida por el DM, el avatar o ilustración, o el icono pixel art.
 */
export default function TokenFigure({ token, tokenImg, size, stroke, strokeWidth, shadowBlur = 4 }) {
    const look   = tokenLook(token);
    const remote = useRemoteImage(tokenImg ? null : look.image);
    const image  = tokenImg || remote;
    const art    = PIXEL_ART[look.art];
    const inner  = size * (look.shape === "npc" ? 0.5 : 0.6);

    const clip = (ctx) => {
        const c = size / 2;
        if (look.shape === "pc") return ctx.arc(c, c, c - 3, 0, Math.PI * 2);
        const points = look.shape === "monster" ? octagon(size, 3)
            : look.shape === "npc" ? [c, 2, size - 2, c, c, size - 2, 2, c]
            : [3, 3, size - 3, 3, size - 3, size - 3, 3, size - 3];
        ctx.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
        ctx.closePath();
    };

    return (
        <Group>
            <Outline shape={look.shape} size={size} fill={look.fill} shadowColor="black" shadowBlur={shadowBlur} shadowOpacity={0.5} />
            {image ? (
                <Group clipFunc={clip} listening={false}>
                    <KonvaImage width={size} height={size} image={image}
                        imageSmoothingEnabled={!image.src?.includes("/assets-privados/")} />
                </Group>
            ) : (
                <Shape listening={false} sceneFunc={(ctx) => {
                    const unit = inner / 12, start = (size - inner) / 2;
                    art.forEach((row, j) => [...row].forEach((tone, i) => {
                        if (!PIXEL_TONES[tone]) return;
                        ctx.fillStyle = PIXEL_TONES[tone];
                        ctx.fillRect(start + i * unit, start + j * unit, unit + 0.35, unit + 0.35);
                    }));
                }} />
            )}
            <Outline shape={look.shape} size={size} stroke={stroke ?? BORDERS[look.shape]} strokeWidth={strokeWidth ?? 2} listening={false} />
        </Group>
    );
}
