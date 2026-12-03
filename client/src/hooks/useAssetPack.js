import { useEffect, useState } from "react";
import { TILE_BY_ID } from "../utils/tileCatalog.js";

const MANIFEST = "/assets-privados/manifest.json";
const EMPTY = { assets: [], tiles: [], tokens: [], skins: {}, replaced: new Set(), byId: {}, tileById: TILE_BY_ID, images: {}, loaded: false };

/**
 * Catálogo importado con los scripts de client/scripts (decoración, suelos y
 * fichas) y sus imágenes. Los packs con licencia no van en el repositorio: si no
 * hay ninguno, llega vacío. `images` se indexa por id; las de ficha, por ruta.
 */
export function useAssetPack({ preload = true } = {}) {
    const [pack, setPack] = useState(EMPTY);

    useEffect(() => {
        let alive = true;
        fetch(MANIFEST, { cache: "no-cache" })
            .then(res => res.ok ? res.json() : {})
            // sin manifiesto, Vite responde con index.html
            .catch(() => ({}))
            .then(({ assets = [], tiles = [], tokens = [], skins = [] }) => {
                if (!alive) return;
                const byId = Object.fromEntries(assets.map(a => [a.id, a]));
                const tileById = { ...TILE_BY_ID, ...Object.fromEntries(tiles.map(t => [t.id, t])) };
                const sources = [...assets, ...tiles].map(a => [a.id, a.img]).concat(tokens.map(t => [t.img, t.img]));

                // Los mapas ya guardados usan ids y rutas de serie: se pintan con lo nuevo
                for (const tile of tiles) {
                    for (const old of tile.replaces ?? []) {
                        tileById[old] = { ...TILE_BY_ID[old], color: tile.color, img: tile.img };
                        sources.push([old, tile.img]);
                    }
                }
                for (const skin of skins) {
                    tileById[skin.id] = { ...TILE_BY_ID[skin.id], img: skin.img };
                    sources.push([skin.id, skin.img]);
                }
                tokens.forEach(t => (t.replaces ?? []).forEach(old => sources.push([old, t.img])));

                setPack({
                    assets, tiles, tokens, byId, tileById, images: {}, loaded: true,
                    skins: Object.fromEntries(skins.map(s => [s.id, s.img])),
                    replaced: new Set(tiles.flatMap(t => t.replaces ?? []))
                });
                if (preload) sources.forEach(([key, src]) => {
                    const image = new window.Image();
                    image.onload = () => alive && setPack(p => ({ ...p, images: { ...p.images, [key]: image } }));
                    image.src = src;
                });
            });
        return () => { alive = false; };
    }, []);

    return pack;
}
