import { useRef, useState } from "react";
import { footprint, nextRotation, fullTerrain, grassTerrain, makeProp, obstacleCells, scatterForest } from "../../../server/src/shared/mapProps.js";
import { generateScene, settleTokens } from "../../../server/src/shared/mapGen.js";

const rectBetween = (a, b) => ({
    x: Math.min(a.col, b.col), y: Math.min(a.row, b.row),
    w: Math.abs(a.col - b.col) + 1, h: Math.abs(a.row - b.row) + 1
});

/**
 * Edición de la decoración: colocar, arrastrar, borrar, marcar zona y generar.
 * Trabaja por las casillas que ocupa cada objeto, no por la silueta de la imagen.
 */
export function useDecorEditor(mapData, setMapData, assetPack, notify) {
    const [selected, setSelected] = useState(null);
    const [zone,     setZone]     = useState(null);
    const [marking,  setMarking]  = useState(false);
    const [undo,     setUndo]     = useState(null); // el mapa antes del último cambio en bloque
    const drag = useRef(null);

    const inBounds = ({ col, row }) =>
        col >= 0 && row >= 0 && col < mapData.grid.cols && row < mapData.grid.rows;

    // El de más abajo es el que se ve encima
    const propAt = ({ col, row }) => (mapData.props ?? [])
        .filter(p => footprint(p).includes(`${col},${row}`))
        .sort((a, b) => b.y - a.y)[0];

    const setProps = (change) => setMapData(prev => ({ ...prev, props: change(prev.props ?? []) }));

    const update = (id, patch) => setProps(list => list.map(p => p.id === id ? { ...p, ...patch } : p));
    const rotate = (id, dir = 1) => setProps(list => list.map(p => p.id === id ? { ...p, rot: nextRotation(p.rot, dir) } : p));

    // Giro con el que se colocan los objetos nuevos (tecla R) y casilla bajo el ratón
    const [placeRot, setPlaceRot] = useState(0);
    const hover = useRef(null);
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
            else drag.current = { id: existing.id, dx: existing.x - cell.col, dy: existing.y - cell.row };
            return;
        }
        const asset = assetPack.byId[selected];
        if (erase) return;
        if (!asset) return notify("Elige un objeto en la paleta o genera un bosque");
        setProps(list => [...list, { ...makeProp(asset, cell.col, cell.row, crypto.randomUUID()), rot: placeRot }]);
    };

    // R: gira el objeto bajo el ratón o, si no hay ninguno, los que se van a colocar
    const rotateKey = (dir) => {
        const target = hover.current && propAt(hover.current);
        if (target) return rotate(target.id, dir);
        const next = nextRotation(placeRot, dir);
        setPlaceRot(next);
        notify(next ? `Los objetos nuevos se colocarán girados ${next}°` : "Los objetos nuevos se colocarán sin girar");
    };

    const move = (cell) => {
        hover.current = cell;
        if (!drag.current || !inBounds(cell)) return;
        if (drag.current.from) return setZone(rectBetween(drag.current.from, cell));
        const { id, dx, dy } = drag.current;
        const other = propAt(cell);
        if (!other || other.id === id) update(id, { x: cell.col + dx, y: cell.row + dy });
    };

    const up = () => {
        if (drag.current?.from) setMarking(false);
        drag.current = null;
    };

    const snapshot = () => setUndo({ props: mapData.props ?? [], terrain: mapData.terrain, tileRot: mapData.tileRot ?? {}, walls: mapData.walls, tokens: mapData.tokens });

    /** Sustituye suelo, muros y decoración; las fichas se conservan. */
    const scene = (id) => {
        const { cols, rows } = mapData.grid;
        const result = generateScene(id, { assets: assetPack.assets, cols, rows });
        if (!result) return notify("Ese escenario necesita un mapa de al menos 10×8");
        snapshot();
        setZone(null);
        setMapData(prev => ({ ...prev, ...result, tileRot: {}, walls: [], tokens: settleTokens(prev.tokens, obstacleCells(result), cols, rows) }));
        notify("Escenario creado — usa Deshacer si prefieres el anterior");
    };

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
        selected, zone, marking, canUndo: Boolean(undo), placeRot,
        select: (id) => { setSelected(id); setMarking(false); },
        markZone: () => setMarking(true),
        clearZone: () => { setZone(null); setMarking(false); },
        leave: () => { hover.current = null; },
        propAt, update, rotate, rotateKey, remove, down, move, up, scene, generate, clear, undo: undoLast
    };
}
