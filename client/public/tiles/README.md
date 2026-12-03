# Assets de tiles — Editor de mapas

Este directorio contiene las imágenes PNG usadas en el editor de mapas tácticos.

La mayoría de los dibujos vienen ahora de los **packs importados** (ver al final): sin ellos, esos tiles se ven como el color o dibujo sencillo de `tileCatalog.js`. Aquí solo quedan los que aún no tienen sustituto: la mesa, la cueva y las fichas de araña y cíclope.

## Estructura

```
tiles/
├── terrain/      Suelos, agua, hierba, lava…
├── walls/        Texturas de muros
├── furniture/    Puertas, mobiliario, cueva…
└── tokens/       Imágenes de criaturas para los tokens del mapa
```

## Convención de nombres

El campo `img` de cada entrada en `src/utils/tileCatalog.js` apunta al archivo:

```
/tiles/{carpeta}/{nombre}.png
```

El `id` del tile en el catálogo no tiene que coincidir con el nombre del archivo; es el campo `img` quien establece la ruta.

## Agregar un tile nuevo

1. Añade el PNG en la carpeta correspondiente (`terrain/`, `walls/` o `furniture/`).
2. En `src/utils/tileCatalog.js`, añade una entrada a `TILE_CATALOG`:

```js
{
  id:       "mi-tile",
  name:     "Nombre visible en la paleta",
  category: "terrain",          // "terrain" | "wall" | "furniture"
  color:    "#5a5a5a",          // color de fallback mientras carga
  img:      "/tiles/terrain/mi-tile.png",
  svg:      TILE_FLOOR_STONE    // SVG usado si la imagen no carga
}
```

3. Añade el `id` al array `VALID_TILE_IDS` en `server/src/services/mapService.js` para que la IA pueda usarlo.

## Agregar una imagen de token

1. Añade el PNG en `tiles/tokens/`.
2. En `src/utils/tileCatalog.js`, añade una entrada a `TOKEN_IMAGES`:

```js
{ id: "mi-criatura", name: "Mi criatura", img: "/tiles/tokens/mi-criatura.png" }
```

## Resolución recomendada

- **32 × 32 px** o múltiplos (64×64 para HiDPI).
- El editor escala todas las imágenes a `cellSize` (32 px por defecto).
- Usa `imageRendering: pixelated` para pixel art; el CSS ya lo aplica en la paleta.

## Licencia de los assets

Todos los assets de este directorio son **CC0 (dominio público)** — uso libre sin restricciones, incluyendo comercial.

### Fuentes

| Pack | Fuente | Licencia |
|---|---|---|
| Tiles de suelo, muros y mobiliario | [Kenney — Roguelike/RPG Pack](https://kenney.nl/assets/roguelike-rpg-pack) | CC0 |
| Tiles de mazmorra | [Kenney — Tiny Dungeon](https://kenney.nl/assets/tiny-dungeon) | CC0 |
| Tiles de cuevas | [Kenney — Roguelike Caves & Dungeons](https://kenney.nl/assets/roguelike-caves-dungeons) | CC0 |
| Tokens de criaturas | [game-icons.net](https://game-icons.net) | CC BY 3.0 / CC0 (varía por icono) |

> Para los tokens de game-icons.net con licencia **CC BY 3.0**, la atribución requerida es:  
> *Icons by Lorc, Delapouite and contributors — https://game-icons.net — CC BY 3.0*

No añadas assets con licencia CC BY-NC o similares restrictivas si el proyecto tiene uso comercial.

## Packs importados (decoración, escenarios y fichas)

La pestaña **Deco** del editor usa packs importados, que **no se guardan en git** porque muchas licencias no permiten redistribuir los archivos.

Packs gratuitos de Craftpix conocidos (árboles, ruinas, cementerio, mazmorra, capilla, templo en ruinas, caminos, orcos, vampiros y limos), directamente desde los zip descargados (necesita `unzip`):

```bash
cd client
node scripts/import-craftpix.js [carpeta-de-descargas]
```

Cualquier otra carpeta de PNG sueltos, como decoración:

```bash
node scripts/import-assets.js <carpeta-con-png> <nombre-del-pack>
```

Las imágenes quedan en `public/assets-privados/` junto a su `manifest.json`. La escala es 32 px = 1 casilla. Los packs llegan al servidor dentro de `dist/`, así que hay que compilar en un equipo que los tenga importados.
