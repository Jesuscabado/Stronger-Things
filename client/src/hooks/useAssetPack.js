import { useEffect, useState } from "react";
import { TILE_BY_ID } from "../utils/tileCatalog.js";

const MANIFEST = "/assets-privados/manifest.json";
const EMPTY = { assets: [], tiles: [], tokens: [], byId: {}, tileById: TILE_BY_ID, images: {}, loaded: false };

/**
 * Catálogo importado con los scripts de client/scripts (decoración, suelos y
 * fichas) y sus imágenes. Los packs con licencia no van en el repositorio: si no
 * hay ninguno, llega vacío. `images` se indexa por id; las de ficha, por ruta.
 */
export function useAssetPack() {
    const [pack, setPack] = useState(EMPTY);

    useEffect(() => {
        let alive = true;
        fetch(MANIFEST, { cache: "no-cache" })
            .then(res => res.ok ? res.json() : {})
            // sin manifiesto, Vite responde con index.html
            .catch(() => ({}))
            .then(({ assets = [], tiles = [], tokens = [] }) => {
                if (!alive) return;
                const byId = Object.fromEntries(assets.map(a => [a.id, a]));
                const tileById = { ...TILE_BY_ID, ...Object.fromEntries(tiles.map(t => [t.id, t])) };
                setPack({ assets, tiles, tokens, byId, tileById, images: {}, loaded: true });
                const sources = [...assets, ...tiles].map(a => [a.id, a.img]).concat(tokens.map(t => [t.img, t.img]));
                sources.forEach(([key, src]) => {
                    const image = new window.Image();
                    image.onload = () => alive && setPack(p => ({ ...p, images: { ...p.images, [key]: image } }));
                    image.src = src;
                });
            });
        return () => { alive = false; };
    }, []);

    return pack;
}
