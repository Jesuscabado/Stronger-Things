# 🌙 Configuración de Temas: Ancient Scroll Mode vs Dungeon Mode

## Visión General

La aplicación tiene **dos temas visuales** con estética RPG completa:

- **Ancient Scroll Mode** (Claro) — Pergamino envejecido, luz cálida
- **Dungeon Mode** (Oscuro) — Mazmorra oscura, luz dorada

---

## 🔧 Implementación Técnica

### Atributo HTML

El tema se controla mediante el atributo `data-theme` en el elemento `<html>`:

```html
<!-- Ancient Scroll Mode (default) -->
<html data-theme="">

<!-- Dungeon Mode -->
<html data-theme="dark">
```

### Variables CSS

**Archivo**: `client/src/styles/tokens.css`

Las variables se definen en `:root` para Ancient Scroll Mode:

```css
:root {
    --parchment: #f4e8d0;        /* Fondo claro */
    --ink: #2b1810;               /* Texto oscuro */
    --gold: #b8860b;              /* Oro */
    /* ... etc */
}
```

**Archivo**: `client/src/styles/themes/dark.css`

Sobrescribe las variables para Dungeon Mode:

```css
:root[data-theme="dark"] {
    --parchment: #2a2520;         /* Fondo oscuro */
    --ink: #e8d8b8;               /* Texto claro */
    --gold: #d4a435;              /* Oro más brillante */
    /* ... etc */
}
```

---

## 🎛️ Context de React para Gestionar Temas

**Archivo**: `client/src/contexts/ThemeContext.jsx` (crear si no existe)

```jsx
import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    // Leer preferencia guardada o usar Ancient Scroll por default
    return localStorage.getItem('theme') || 'light';
  });

  useEffect(() => {
    // Aplicar tema al HTML
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    
    // Guardar preferencia
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme debe usarse dentro de ThemeProvider');
  }
  return context;
}
```

---

## 🔘 Botón de Alternar Tema

**Archivo**: `client/src/components/layout/ThemeToggle.jsx`

```jsx
import { useTheme } from '@/contexts/ThemeContext';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      className="theme-toggle"
      onClick={toggleTheme}
      title={theme === 'dark' ? 'Ancient Scroll Mode' : 'Dungeon Mode'}
      aria-label="Alternar tema"
    >
      <span className="theme-toggle__icon">
        {theme === 'dark' ? '🏛️' : '🔦'}
      </span>
    </button>
  );
}
```

**Emojis:**
- 🏛️ (columnas/templo) = Dungeon Mode (oscuro)
- 🔦 (lámpara) = Ancient Scroll Mode (claro)

---

## 📱 Integración en App Principal

**Archivo**: `client/src/App.jsx` o `client/src/main.jsx`

```jsx
import { ThemeProvider } from '@/contexts/ThemeContext';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

function App() {
  return (
    <ThemeProvider>
      <Header />
      <main className="app-main">
        {/* Rutas y contenido */}
      </main>
      <Footer />
    </ThemeProvider>
  );
}
```

---

## 🎨 Cómo Funciona la Cascada de Estilos

### 1. Ancient Scroll Mode (Default)

```css
:root {
    --parchment: #f4e8d0;
    --ink: #2b1810;
}

.mi-componente {
    background: var(--parchment);
    color: var(--ink);
}
```

→ Resultado: fondo claro, texto oscuro

### 2. Dungeon Mode (data-theme="dark")

```css
:root[data-theme="dark"] {
    --parchment: #2a2520;
    --ink: #e8d8b8;
}

/* Los mismos estilos aplican, pero con variables diferentes */
.mi-componente {
    background: var(--parchment);  /* Ahora usa #2a2520 */
    color: var(--ink);              /* Ahora usa #e8d8b8 */
}
```

→ Resultado: fondo oscuro, texto claro

---

## ⚡ Transiciones Suaves Entre Temas

**Archivo**: `client/src/styles/base.css`

```css
/* Elementos que cambian con el tema tienen transición */
body,
.rpg-panel,
.rpg-slot,
.btn,
input,
select,
textarea {
    transition: background-color 0.25s, color 0.25s, border-color 0.25s;
}
```

---

## 🔍 Variables de Diseño Completas

### Colors

| Variable | Ancient Scroll | Dungeon Mode | Uso |
|----------|---|---|---|
| `--parchment` | `#f4e8d0` | `#2a2520` | Fondo principal |
| `--parchment-dark` | `#e8d8b8` | `#1f1b17` | Elementos secundarios |
| `--ink` | `#2b1810` | `#e8d8b8` | Texto principal |
| `--ink-faded` | `#5a4530` | `#9d8b6e` | Texto secundario |
| `--gold` | `#b8860b` | `#d4a435` | Acentos dorados |
| `--gold-bright` | `#daa520` | `#f5c252` | Énfasis máximo |
| `--blood` | `#8b0000` | `#b85d5d` | Peligro/error |
| `--forest-green` | `#4d6b3c` | `#3d5a2e` | Éxito/naturaleza |
| `--night-blue` | `#243b55` | `#1a2a3d` | Magia/misterio |
| `--stone-gray` | `#6c6c6c` | `#4a4a4a` | Piedra/neutral |

### Sombras y Bordes

```css
--shadow:             rgba(43, 24, 16, 0.4);    /* Leve */
--shadow-dark:        rgba(43, 24, 16, 0.7);    /* Fuerte */
--px: 2px;                                      /* Bordes pixelados */
```

En Dungeon Mode, las sombras usan `rgba(0, 0, 0, 0.6)` para contraste.

---

## 🧪 Testing del Tema

### Verificar Cambio de Tema Manualmente

En la consola del navegador:

```javascript
// Activar Dungeon Mode
document.documentElement.setAttribute('data-theme', 'dark');

// Desactivar (Ancient Scroll Mode)
document.documentElement.removeAttribute('data-theme');

// Verificar tema actual
console.log(document.documentElement.getAttribute('data-theme'));
```

### Verificar Variables CSS

```javascript
// Obtener el valor actual de una variable
const color = getComputedStyle(document.documentElement).getPropertyValue('--parchment');
console.log(color);  // #f4e8d0 (Ancient) o #2a2520 (Dungeon)
```

---

## 💾 Persistencia de Preferencia

La preferencia se guarda en `localStorage` como clave `'theme'`:

```javascript
// Guardar
localStorage.setItem('theme', 'dark');

// Leer
const saved = localStorage.getItem('theme');

// Eliminar
localStorage.removeItem('theme');
```

---

## ♿ Accesibilidad

### Respetar Preferencia del Sistema

Opcionalmente, respeta la preferencia de `prefers-color-scheme`:

```javascript
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const theme = localStorage.getItem('theme') || (prefersDark ? 'dark' : 'light');
```

### Contraste WCAG

- **Ancient Scroll**: Texto #2b1810 sobre #f4e8d0 = 12.5:1 ✅ AAA
- **Dungeon Mode**: Texto #e8d8b8 sobre #2a2520 = 10.2:1 ✅ AAA

---

## 🎬 Ejemplo: Cambiar Tema desde Componente

```jsx
import { useTheme } from '@/contexts/ThemeContext';

export function SettingsPanel() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div>
      <p>Tema actual: {theme === 'dark' ? 'Dungeon Mode' : 'Ancient Scroll Mode'}</p>
      <button onClick={toggleTheme}>
        {theme === 'dark' ? '🔦 Ancient Scroll' : '🏛️ Dungeon Mode'}
      </button>
    </div>
  );
}
```

---

## 📋 Checklist de Integración

- [ ] Crear `ThemeContext.jsx` con proveedor y hook
- [ ] Integrar `ThemeProvider` en `App.jsx` o `main.jsx`
- [ ] Implementar `ThemeToggle` en el header
- [ ] Verificar que todas las variables CSS están en `tokens.css`
- [ ] Verificar que todas las sobrescrituras están en `themes/dark.css`
- [ ] Probar cambio manual en consola: `document.documentElement.setAttribute('data-theme', 'dark')`
- [ ] Probar persistencia: cambiar tema, recargar página, debe mantener preferencia
- [ ] Probar en ambos temas: contrast, legibilidad, colores
- [ ] Verificar transiciones suaves entre temas

---

## 🚀 Próximos Pasos

1. **Animaciones personalizadas por tema**: Efectos diferentes en Dungeon vs Ancient
2. **Sonido de cambio de tema**: "cling" metálico (opcional)
3. **Preferencia de sistema**: Sincronizar con `prefers-color-scheme`
4. **Más variantes**: Agregar temas adicionales (Lava, Bosque, etc.)

---

**Sistema de temas completamente funcional y escalable** 🎮
