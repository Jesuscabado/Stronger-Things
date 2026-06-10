# 🎮 Sistema de Diseño RPG de 16 bits

Diseño completo para una aplicación de gestión de campañas D&D con estética de RPG clásico (SNES, Final Fantasy VI, Chrono Trigger).

## Visión General

El sistema de diseño combina:
- **Estética retro**: Bordes pixelados, paneles de pergamino, colores nostálgicos
- **UX moderna**: Responsive, accesible, transiciones suaves
- **Temas duales**: "Ancient Scroll Mode" (claro) y "Dungeon Mode" (oscuro)

---

## 🎨 Paleta de Colores

### Ancient Scroll Mode (Modo Claro)

| Color | Hex | Uso |
|-------|-----|-----|
| Pergamino | `#f4e8d0` | Fondo principal |
| Pergamino Oscuro | `#e8d8b8` | Elementos secundarios |
| Tinta | `#2b1810` | Texto principal |
| Oro | `#b8860b` | Bordes, acentos |
| Oro Brillante | `#daa520` | Énfasis, botones |
| Sangre | `#8b0000` | Peligro, errores |
| Piedra Gris | `#6c6c6c` | Paneles alternativos |
| Bosque Verde | `#4d6b3c` | Éxito, naturaleza |
| Azul Noche | `#243b55` | Magia, misterio |

### Dungeon Mode (Modo Oscuro)

Los colores se invierten manteniendo contraste:
- Pergamino → `#2a2520` (marrón oscuro)
- Tinta → `#e8d8b8` (crema clara)
- Oro → `#d4a435` (oro más brillante)
- Sangre → `#b85d5d` (rojo más suave)

---

## 🧩 Componentes Reutilizables

### 1. **RPGPanel** — Panel base con variantes

Panel con bordes pixelados y estilos temáticos.

```jsx
import { RPGPanel } from '@/components/rpg';

// Pergamino (default)
<RPGPanel>
  <RPGPanel.Title>Título</RPGPanel.Title>
  Contenido...
</RPGPanel>

// Variantes
<RPGPanel variant="stone">...</RPGPanel>
<RPGPanel variant="wood">...</RPGPanel>
<RPGPanel variant="magic">...</RPGPanel>
<RPGPanel variant="danger">...</RPGPanel>
<RPGPanel variant="success">...</RPGPanel>
```

**Props:**
- `variant`: 'default' | 'stone' | 'wood' | 'magic' | 'danger' | 'success'
- `className`: string adicional

---

### 2. **RPGBadge** — Etiqueta pixelada

Etiqueta con sombra dura para estados, dificultades, etc.

```jsx
import { RPGBadge } from '@/components/rpg';

<RPGBadge>Oro</RPGBadge>
<RPGBadge variant="danger">Peligro</RPGBadge>
<RPGBadge variant="success">Éxito</RPGBadge>
<RPGBadge variant="magic">Mágico</RPGBadge>
```

**Props:**
- `variant`: 'default' | 'danger' | 'success' | 'magic'

---

### 3. **RPGSlot** — Celda de inventario

Cuadrado pixelado para objetos, con icono y contador.

```jsx
import { RPGSlot } from '@/components/rpg';

<RPGSlot 
  icon="⚔️" 
  count={5} 
  title="Espada +1"
  onClick={handleClick}
/>
```

**Props:**
- `icon`: string (emoji o carácter)
- `count`: number | null
- `title`: string
- `onClick`: function

---

### 4. **RPGGrid** — Grilla de slots

Grilla responsiva para arranjos de inventario, misiones, etc.

```jsx
import { RPGGrid, RPGSlot } from '@/components/rpg';

<RPGGrid>
  {items.map(item => (
    <RPGSlot key={item.id} icon={item.icon} count={item.count} />
  ))}
</RPGGrid>

// Compacta (slots más pequeños)
<RPGGrid compact>
  {items.map(...)}
</RPGGrid>
```

**Props:**
- `compact`: boolean
- `children`: ReactNode

---

### 5. **RPGListItem** — Fila de lista

Elemento de lista con icono, título, descripción.

```jsx
import { RPGListItem } from '@/components/rpg';

<RPGListItem
  icon="🗺️"
  title="La Cueva del Dragón"
  description="Nivel recomendado: 5"
  onClick={handleClick}
/>
```

**Props:**
- `icon`: string
- `title`: string
- `description`: string
- `onClick`: function

---

### 6. **RPGPage** — Estructura de página

Contenedor de página estilo menú RPG con título y subtítulo.

```jsx
import { RPGPage, RPGSection } from '@/components/rpg';

<RPGPage 
  title="Gestión de Campañas" 
  subtitle="Elige tu aventura"
>
  <RPGSection title="Sección 1">
    ...
  </RPGSection>
</RPGPage>
```

**Props:**
- `title`: string
- `subtitle`: string

---

### 7. **RPGSection** — Sección dentro de página

Agrupa contenido con título decorativo.

```jsx
import { RPGSection } from '@/components/rpg';

<RPGSection title="⚔️ Personajes">
  {characters.map(char => (
    <RPGListItem key={char.id} {...char} />
  ))}
</RPGSection>
```

**Props:**
- `title`: string
- `children`: ReactNode
- `className`: string

---

### 8. **RPGDivider** — Línea decorativa

Divisor pixelado entre secciones.

```jsx
import { RPGDivider } from '@/components/rpg';

<RPGDivider />
```

---

## 📐 Uso de Tokens CSS

Las variables CSS están definidas en `styles/tokens.css` y sobrescritas en `styles/themes/dark.css`.

```css
/* Variables disponibles */
--parchment              /* Fondo principal */
--ink                    /* Texto */
--gold                   /* Acentos dorados */
--blood                  /* Rojo/peligro */
--forest-green           /* Verde natural */
--night-blue             /* Azul mágico */
--stone-gray             /* Gris piedra */
--px                     /* Tamaño de borde (2px) */
--transition-fast        /* Transiciones pixel art (0.12s steps) */
--transition-normal      /* Transiciones suaves (0.25s) */
```

Ejemplo:

```css
.mi-componente {
  border: var(--px) solid var(--gold);
  color: var(--ink);
  background: var(--parchment);
  transition: all var(--transition-normal);
}
```

---

## 🌙 Alternancia de Temas

Los temas se controlan con `data-theme` en el elemento `<html>`.

```javascript
// En ThemeContext o ThemeToggle:
document.documentElement.setAttribute('data-theme', 'dark'); // Dungeon Mode
document.documentElement.removeAttribute('data-theme');      // Ancient Scroll Mode
```

**Automático en componentes:**
Los estilos CSS usan selectores `:root[data-theme="dark"]` para sobrescribir variables.

---

## 📱 Responsive

Todos los componentes son responsivos:
- **RPGGrid**: Usa `grid-template-columns: repeat(auto-fill, minmax(120px, 1fr))`
- **RPGSlot**: Aspect ratio 1:1, escalable
- **RPGPanel**: Padding adaptativo en móvil (via media queries en `responsive.css`)

Breakpoints estándar:
- `1024px`: Tablet
- `768px`: Móvil grande
- `480px`: Móvil pequeño

---

## 🎯 Ejemplos Completos

Hay ejemplos funcionales en `components/rpg/examples/`:

1. **CampaignDashboard** — Dashboard de campaña con múltiples paneles
2. **SharedInventoryPage** — Página de inventario compartido
3. **BestiaryPage** — Catálogo de criaturas

Importar ejemplos:

```jsx
import { CampaignDashboard, SharedInventoryPage, BestiaryPage } from '@/components/rpg/examples';
```

---

## 🎬 Animaciones y Transiciones

### Hover Effects (Pixel Art)

```css
/* Botones y slots responden con movimiento pequeño */
.rpg-slot:hover {
  transform: translate(calc(var(--px) * -0.5), calc(var(--px) * -0.5));
  box-shadow: var(--px) calc(var(--px) * 1.5) 6px var(--shadow);
}
```

### Transiciones de Tema

Las transiciones entre temas usan `transition: all 0.25s`:

```css
.rpg-panel,
.rpg-slot,
.rpg-list-item {
  transition: all var(--transition-normal);
}
```

---

## ♿ Accesibilidad

- **Contraste**: Todos los colores cumplen WCAG AA (7:1+)
- **Focus states**: Los botones tienen estilos visibles en `:focus`
- **Semántica HTML**: Usar `<button>`, `<h2>`, etc. adecuadamente
- **Alt text**: Emojis en `title` o etiqueta ARIA donde sea necesario

---

## 📦 Estructura de Archivos

```
client/src/
├── styles/
│   ├── tokens.css                    /* Variables de diseño */
│   ├── themes/
│   │   └── dark.css                  /* Dungeon Mode */
│   └── components/
│       └── rpg-borders.css           /* Estilos base RPG */
└── components/
    └── rpg/
        ├── index.js                  /* Exporta todos */
        ├── RPGPanel.jsx
        ├── RPGBadge.jsx
        ├── RPGSlot.jsx
        ├── RPGGrid.jsx
        ├── RPGListItem.jsx
        ├── RPGPage.jsx
        ├── RPGSection.jsx
        ├── RPGDivider.jsx
        └── examples/
            ├── CampaignDashboard.jsx
            ├── SharedInventoryPage.jsx
            ├── BestiaryPage.jsx
            └── index.js
```

---

## 🚀 Próximos Pasos

1. **Integrar en páginas**: Reemplazar componentes existentes con componentes RPG
2. **Iconografía pixel art**: Crear o descargar set de iconos 16-bit
3. **Animaciones avanzadas**: Transiciones entre pantallas tipo JRPG
4. **Efectos de sonido**: Sonidos pixel art al interactuar (opcional)
5. **Modal de diálogo RPG**: Estilo de caja de diálogo clásica

---

## 📚 Referencias Visuales

- Final Fantasy VI
- Chrono Trigger
- Sea of Stars
- Octopath Traveler
- Dragon Quest XI

---

**Desarrollado con ❤️ para adventureros de D&D**
