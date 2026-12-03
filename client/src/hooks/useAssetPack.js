import { useEffect, useState } from "react";

const MANIFEST = "/assets-privados/manifest.json";

/**
 * Catálogo de decoración importado con scripts/import-assets.js y sus imágenes.
 * Los packs con licencia no van en el repositorio: si no hay ninguno, llega vacío.
 */
export function useAssetPack() {
    const [pack, setPack] = useState({ assets: [], byId: {}, images: {}, loaded: false });

    useEffect(() => {
        let alive = true;
        fetch(MANIFEST, { cache: "no-cache" })
            .then(res => res.ok ? res.json() : { assets: [] })
            // sin manifiesto, Vite responde con index.html
            .catch(() => ({ assets: [] }))
            .then(({ assets = [] }) => {
                if (!alive) return;
                const byId = Object.fromEntries(assets.map(a => [a.id, a]));
                setPack({ assets, byId, images: {}, loaded: true });
                assets.forEach(asset => {
                    const image = new window.Image();
                    image.onload = () => alive && setPack(p => ({ ...p, images: { ...p.images, [asset.id]: image } }));
                    image.src = asset.img;
                });
            });
        return () => { alive = false; };
    }, []);

    return pack;
}
