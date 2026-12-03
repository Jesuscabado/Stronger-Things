/**
 * ComponentShowcase — Página de demostración de todos los componentes RPG
 * Útil para QA y referencia visual
 */

import {
  RPGPage,
  RPGSection,
  RPGPanel,
  RPGBadge,
  RPGGrid,
  RPGSlot,
  RPGListItem,
  RPGDivider
} from '../index';

export function ComponentShowcase() {
  return (
    <RPGPage
      title="🎮 Vitrina de Componentes RPG"
      subtitle="Todos los elementos del sistema de diseño"
    >
      {/* ─── RPGPanel ─── */}
      <RPGSection title="📦 RPGPanel — Variantes">
        <RPGPanel>
          <RPGPanel.Title>Pergamino (Default)</RPGPanel.Title>
          Este es un panel de pergamino clásico, el más común en la aplicación.
        </RPGPanel>

        <RPGPanel variant="stone">
          <RPGPanel.Title>Piedra</RPGPanel.Title>
          Perfecto para secciones de información importante o neutral.
        </RPGPanel>

        <RPGPanel variant="wood">
          <RPGPanel.Title>Madera</RPGPanel.Title>
          Uso para menús, opciones y selecciones.
        </RPGPanel>

        <RPGPanel variant="magic">
          <RPGPanel.Title>Mágico</RPGPanel.Title>
          Para hechizos, poderes especiales y elementos mágicos.
        </RPGPanel>

        <RPGPanel variant="danger">
          <RPGPanel.Title>Peligro</RPGPanel.Title>
          Advertencias, enemigos peligrosos y riesgos.
        </RPGPanel>

        <RPGPanel variant="success">
          <RPGPanel.Title>Éxito</RPGPanel.Title>
          Logros, recompensas y estados positivos.
        </RPGPanel>
      </RPGSection>

      <RPGDivider />

      {/* ─── RPGBadge ─── */}
      <RPGSection title="🏷️ RPGBadge — Variantes">
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <RPGBadge>Default (Oro)</RPGBadge>
          <RPGBadge variant="danger">Peligro</RPGBadge>
          <RPGBadge variant="success">Éxito</RPGBadge>
          <RPGBadge variant="magic">Mágico</RPGBadge>
        </div>
        <p style={{ marginTop: '1rem', color: 'var(--ink-faded)', fontSize: '0.9rem' }}>
          Perfectas para estados, dificultades, tipos de objeto, etc.
        </p>
      </RPGSection>

      <RPGDivider />

      {/* ─── RPGSlot ─── */}
      <RPGSection title="⬜ RPGSlot — Grid de Inventario">
        <p style={{ marginBottom: '1rem', color: 'var(--ink-faded)', fontSize: '0.9rem' }}>
          Usa RPGGrid para crear grillas responsivas de objetos
        </p>
        <RPGGrid>
          <RPGSlot icon="⚔️" count={3} title="Espada mágica" />
          <RPGSlot icon="🛡️" count={1} title="Escudo" />
          <RPGSlot icon="📜" count={7} title="Pergaminos" />
          <RPGSlot icon="🧪" count={12} title="Pociones de cura" />
          <RPGSlot icon="💎" count={2} title="Cristales" />
          <RPGSlot icon="🔑" count={1} title="Llave misteriosa" />
          <RPGSlot icon="📚" count={4} title="Libros" />
          <RPGSlot icon="💰" count={500} title="Monedas" />
        </RPGGrid>

        <p style={{ marginTop: '1.5rem', marginBottom: '1rem', color: 'var(--ink-faded)', fontSize: '0.9rem' }}>
          Versión compacta (compact)
        </p>
        <RPGGrid compact>
          <RPGSlot icon="⚔️" count={3} />
          <RPGSlot icon="🛡️" count={1} />
          <RPGSlot icon="📜" count={7} />
          <RPGSlot icon="🧪" count={12} />
          <RPGSlot icon="💎" count={2} />
          <RPGSlot icon="🔑" count={1} />
          <RPGSlot icon="📚" count={4} />
          <RPGSlot icon="💰" count={500} />
        </RPGGrid>
      </RPGSection>

      <RPGDivider />

      {/* ─── RPGListItem ─── */}
      <RPGSection title="📋 RPGListItem — Listas">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <RPGListItem
            icon="🗺️"
            title="La Cueva del Dragón"
            description="Un antiguo dragón azul habita esta caverna. Nivel recomendado: 5+"
          />
          <RPGListItem
            icon="🏰"
            title="Castillo del Rey Oscuro"
            description="Fortaleza enemiga defendida por una guarnición de 100 orcos"
          />
          <RPGListItem
            icon="🌳"
            title="Bosque Encantado"
            description="Tierra mágica donde habitan los elfos antiguos"
          />
          <RPGListItem
            icon="⛺"
            title="Campamento Nómada"
            description="Mercaderes que venden pociones raras y artefactos"
          />
        </div>
      </RPGSection>

      <RPGDivider />

      {/* ─── Combinaciones ─── */}
      <RPGSection title="🔗 Combinaciones Comunes">
        <RPGPanel variant="magic">
          <RPGPanel.Title>⚔️ Encuentro de Batalla</RPGPanel.Title>
          <p style={{ marginBottom: '1rem' }}>
            Enfrentas un Orco Guerrero CR 3 en la entrada de la fortaleza.
          </p>
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ marginBottom: '0.5rem' }}>
              Dificultad:{' '}
              <RPGBadge variant="danger">Peligrosa</RPGBadge>
            </div>
            <div>
              Estado:{' '}
              <RPGBadge variant="success">Encontrado</RPGBadge>
            </div>
          </div>
        </RPGPanel>

        <RPGPanel variant="wood">
          <RPGPanel.Title>💰 Recompensas Obtenidas</RPGPanel.Title>
          <p style={{ marginBottom: '1rem' }}>
            Tras derrotar al enemigo, obtuviste:
          </p>
          <RPGGrid compact>
            <RPGSlot icon="💰" count={500} title="Monedas de oro" />
            <RPGSlot icon="⚔️" count={1} title="Espada +2" />
            <RPGSlot icon="🏆" count={1} title="Trofeo de victoria" />
          </RPGGrid>
        </RPGPanel>

        <RPGPanel variant="success">
          <RPGPanel.Title>✨ Misión Completada</RPGPanel.Title>
          <div style={{ marginBottom: '1rem' }}>
            <strong>Rescatar a los aldeanos</strong>
            <p style={{ color: 'var(--ink-faded)', fontSize: '0.9rem' }}>
              Liberaste a 10 aldeanos del cautiverio
            </p>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <RPGBadge variant="success">Completada</RPGBadge>
            <RPGBadge variant="magic">+2000 XP</RPGBadge>
          </div>
        </RPGPanel>
      </RPGSection>

      <RPGDivider />

      {/* ─── Tipografía ─── */}
      <RPGSection title="🔤 Tipografía">
        <h1 style={{ marginBottom: '1rem' }}>Heading 1 — h1</h1>
        <h2 style={{ marginBottom: '1rem' }}>Heading 2 — h2</h2>
        <h3 style={{ marginBottom: '1rem' }}>Heading 3 — h3</h3>

        <p style={{ marginBottom: '1rem' }}>
          Párrafo de texto normal usando la fuente serif "EB Garamond" con
          tamaño 18px y interlineado 1.6 para máxima legibilidad.
        </p>

        <p style={{ marginBottom: '1rem', color: 'var(--ink-faded)' }}>
          Texto secundario con color atenuado (--ink-faded) para información
          adicional o descriptiva.
        </p>

        <p style={{ marginBottom: '1rem', fontStyle: 'italic', color: 'var(--ink-faded)' }}>
          Texto en itálica para énfasis narrativo o subtítulos en estilo medieval.
        </p>

        <p style={{ marginBottom: '1rem' }}>
          <strong>Texto en negrita</strong> para énfasis fuerte.
        </p>

        <a href="#" style={{ marginRight: '1rem' }}>
          Enlace estándar con subrayado
        </a>
      </RPGSection>

      <RPGDivider />

      {/* ─── Notas Técnicas ─── */}
      <RPGPanel variant="stone">
        <RPGPanel.Title>📚 Notas Técnicas</RPGPanel.Title>
        <ul style={{ marginLeft: '1.5rem', color: 'var(--ink)', lineHeight: '1.8' }}>
          <li>
            <strong>Tipografía</strong>: Cinzel (títulos) + EB Garamond (cuerpo)
          </li>
          <li>
            <strong>Colores</strong>: Basados en paleta de RPG clásicos de 16 bits
          </li>
          <li>
            <strong>Responsivo</strong>: Todos los componentes usan CSS Grid/Flexbox
          </li>
          <li>
            <strong>Temas</strong>: Ancient Scroll (claro) + Dungeon Mode (oscuro)
          </li>
          <li>
            <strong>Animaciones</strong>: Transiciones suaves sin perder estética retro
          </li>
          <li>
            <strong>Accesibilidad</strong>: Cumple WCAG AA, contraste 7:1+
          </li>
        </ul>
      </RPGPanel>

      <RPGDivider />

      <RPGPanel variant="default">
        <RPGPanel.Title>🎮 Sistema de Diseño Completo</RPGPanel.Title>
        <p>
          Todos estos componentes están disponibles en{' '}
          <code style={{ background: 'var(--parchment-shadow)', padding: '0.2rem 0.4rem' }}>
            components/rpg/
          </code>
          .
        </p>
        <p style={{ marginTop: '1rem', color: 'var(--ink-faded)' }}>
          Documentación completa en <code>RPG_DESIGN_SYSTEM.md</code>
        </p>
      </RPGPanel>
    </RPGPage>
  );
}

ComponentShowcase.displayName = 'ComponentShowcase';
