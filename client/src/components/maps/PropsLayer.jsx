import { Layer, Rect, Group, Image as KonvaImage } from "react-konva";
import { footprint, propBox } from "../../../../server/src/shared/mapProps.js";

const CELL = 32;

const cellRect = (key, inset) => {
    const [x, y] = key.split(",").map(Number);
    return { x: x * CELL + inset, y: y * CELL + inset, width: CELL - inset * 2, height: CELL - inset * 2 };
};

/**
 * Árboles, muebles y demás decoración. Un píxel de la imagen es un píxel del
 * mapa, y su punto de anclaje cae en el centro de la casilla (x, y).
 */
export default function PropsLayer({ props = [], assetPack, showCells = false }) {
    // Los de más abajo tapan a los de más arriba
    const sorted = [...props].sort((a, b) => a.y - b.y);
    return (
        <Layer listening={false}>
            {sorted.map(p => {
                const asset = assetPack.byId[p.asset];
                const image = assetPack.images[p.asset];
                if (!asset || !image) {
                    // Pack sin importar: se marca la casilla para que el obstáculo se vea
                    return <Rect key={p.id} {...cellRect(`${p.x},${p.y}`, 6)} cornerRadius={10} fill="#2f5a2a" />;
                }
                // al voltear, el eje es el centro del objeto, no el de la casilla
                const offsetX = p.flip ? 2 * (asset.center ?? asset.anchorX) - asset.anchorX : asset.anchorX;
                // Se gira sobre el centro de sus casillas y se lleva al centro de las casillas giradas
                const { base, box } = propBox(p);
                const from = { x: (base.left + base.w / 2) * CELL, y: (base.top + base.h / 2) * CELL };
                const to   = { x: (box.left  + box.w  / 2) * CELL, y: (box.top  + box.h  / 2) * CELL };
                return (
                    <Group key={p.id} x={to.x} y={to.y} rotation={p.rot ?? 0}>
                        <KonvaImage image={image}
                            x={p.x * CELL + CELL / 2 - from.x} y={p.y * CELL + CELL / 2 - from.y}
                            width={asset.w} height={asset.h}
                            offsetX={offsetX} offsetY={asset.anchorY}
                            scaleX={p.flip ? -1 : 1}
                            imageSmoothingEnabled={false} />
                    </Group>
                );
            })}
            {showCells && sorted.flatMap(p => footprint(p).map(key => (
                <Rect key={`${p.id}-${key}`} {...cellRect(key, 1)}
                    stroke={p.blocks ? "#ff6644" : "#ffffff"} strokeWidth={1} dash={[4, 3]} opacity={0.8} />
            )))}
        </Layer>
    );
}
