import { useRef, useState } from "react";
import { fullTerrain, grassTerrain, scatterForest } from "../../../server/src/shared/mapProps.js";

const rectBetween = (a, b) => ({
    x: Math.min(a.col, b.col), y: Math.min(a.row, b.row),
    w: Math.abs(a.col - b.col) + 1, h: Math.abs(a.row - b.row) + 1
});

/**
 * Edición de la decoración: colocar, arrastrar, borrar, marcar zona y generar.
 * Trabaja por casillas (la del tronco), no por la silueta de la imagen.
 */
export function useDecorEditor(mapData, setMapData, assetPack, notify) {
    const [selected, setSelected] = useState(null);
    const [zone,     setZone]     = useState(null);
    const [marking,  setMarking]  = useState(false);
    const [undo,     setUndo]     = useState(null); // decoración y suelo antes del último cambio en bloque
    const drag = useRef(null);

    const inBounds = ({ col, row }) =>
        col >= 0 && row >= 0 && col < mapData.grid.cols && row < mapData.grid.rows;

    const propAt = ({ col, row }) => (mapData.props ?? []).find(p => p.x === col && p.y === row);

    const setProps = (change) => setMapData(prev => ({ ...prev, props: change(prev.props ?? []) }));

    const update = (id, patch) => setProps(list => list.map(p => p.id === id ? { ...p, ...patch } : p));
    const remove = (id) => setProps(list => list.filter(p => p.id !== id));

    const down = (cell, erase) => {
        if (!inBounds(cell)) return;
        if (marking) {
            drag.current = { from: cell };
            setZone(rectBetween(cell, cell));
            return;
        }
        const existing = propAt(cell);
        if (existing) {
            if (erase) remove(existing.id);
            else drag.current = { id: existing.id };
            return;
        }
        const asset = assetPack.byId[selected];
        if (erase) return;
        if (!asset) return notify("Elige un objeto en la paleta o genera un bosque");
        setProps(list => [...list, { id: crypto.randomUUID(), asset: asset.id, x: cell.col, y: cell.row, flip: false, blocks: asset.blocks }]);
    };

    const move = (cell) => {
        if (!drag.current || !inBounds(cell)) return;
        if (drag.current.from) return setZone(rectBetween(drag.current.from, cell));
        if (!propAt(cell)) update(drag.current.id, { x: cell.col, y: cell.row });
    };

    const up = () => {
        if (drag.current?.from) setMarking(false);
        drag.current = null;
    };

    const snapshot = () => setUndo({ props: mapData.props ?? [], terrain: mapData.terrain });

    const generate = ({ grass, ...options }) => {
        const painted = fullTerrain(mapData.terrain, mapData.grid.cols, mapData.grid.rows);
        const terrain = grass ? grassTerrain(painted, zone) : painted;
        const added = scatterForest({
            ...options, terrain, area: zone,
            tokens: mapData.tokens, props: mapData.props ?? [], assets: assetPack.assets
        });
        if (!added.length && !grass) return notify("No queda sitio libre para plantar ahí");
        snapshot();
        setMapData(prev => ({ ...prev, terrain: grass ? terrain : prev.terrain, props: [...(prev.props ?? []), ...added] }));
        notify(`${added.length} objetos añadidos`);
    };

    const clear = () => {
        snapshot();
        setProps(list => zone
            ? list.filter(p => p.x < zone.x || p.y < zone.y || p.x >= zone.x + zone.w || p.y >= zone.y + zone.h)
            : []);
    };

    const undoLast = () => {
        if (!undo) return;
        setMapData(prev => ({ ...prev, ...undo }));
        setUndo(null);
    };

    return {
        selected, zone, marking, canUndo: Boolean(undo),
        select: (id) => { setSelected(id); setMarking(false); },
        markZone: () => setMarking(true),
        clearZone: () => { setZone(null); setMarking(false); },
        propAt, update, remove, down, move, up, generate, clear, undo: undoLast
    };
}
