import { Layer, Rect, Image as KonvaImage } from "react-konva";

const CELL = 32;

/**
 * Árboles y demás decoración. Un píxel de la imagen es un píxel del mapa, y el
 * punto de anclaje (el tronco) cae en el centro de su casilla.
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
                    return <Rect key={p.id} x={p.x * CELL + 6} y={p.y * CELL + 6} width={CELL - 12} height={CELL - 12}
                        cornerRadius={10} fill="#2f5a2a" />;
                }
                return <KonvaImage key={p.id} image={image}
                    x={p.x * CELL + CELL / 2} y={p.y * CELL + CELL / 2}
                    width={asset.w} height={asset.h}
                    offsetX={asset.anchorX} offsetY={asset.anchorY}
                    scaleX={p.flip ? -1 : 1}
                    imageSmoothingEnabled={false} />;
            })}
            {showCells && sorted.map(p => (
                <Rect key={`c-${p.id}`} x={p.x * CELL + 1} y={p.y * CELL + 1} width={CELL - 2} height={CELL - 2}
                    stroke={p.blocks ? "#ff6644" : "#ffffff"} strokeWidth={1} dash={[4, 3]} opacity={0.8} />
            ))}
        </Layer>
    );
}
