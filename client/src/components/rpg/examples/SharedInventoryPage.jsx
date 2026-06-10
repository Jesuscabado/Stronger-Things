/**
 * SharedInventoryPage — Página de inventario compartido del grupo
 * Ejemplo de uso extenso de RPGGrid y RPGSlot
 */

import {
  RPGPage,
  RPGSection,
  RPGPanel,
  RPGGrid,
  RPGSlot,
  RPGBadge,
  RPGDivider
} from '../index';

export function SharedInventoryPage({ inventory = [] }) {
  const defaultInventory = [
    { id: 1, icon: '⚔️', name: 'Espada +1', count: 2 },
    { id: 2, icon: '🛡️', name: 'Escudo mágico', count: 1 },
    { id: 3, icon: '🧙', name: 'Anillo de protección', count: 1 },
    { id: 4, icon: '📜', name: 'Pergaminos arcanos', count: 7 },
    { id: 5, icon: '🧪', name: 'Pociones de cura', count: 12 },
    { id: 6, icon: '🏺', name: 'Pociones de poder', count: 3 },
    { id: 7, icon: '💎', name: 'Cristales mágicos', count: 5 },
    { id: 8, icon: '🔑', name: 'Llaves misteriosas', count: 2 },
    { id: 9, icon: '📚', name: 'Libros antiguos', count: 4 },
    { id: 10, icon: '🏆', name: 'Trofeos de batalla', count: 3 },
    { id: 11, icon: '💰', name: 'Monedas de oro', count: 500 },
    { id: 12, icon: '✨', name: 'Polvo de estrellas', count: 8 }
  ];

  const items = inventory.length > 0 ? inventory : defaultInventory;
  const totalValue = items.reduce((sum, item) => sum + (item.count || 0), 0);

  return (
    <RPGPage
      title="💰 Tesorería del Grupo"
      subtitle="Inventario compartido de la campaña"
    >
      {/* ─── Resumen ─── */}
      <RPGPanel variant="magic">
        <RPGPanel.Title>📊 Resumen del Inventario</RPGPanel.Title>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: '1.5rem'
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: '800', color: 'var(--gold)' }}>
              {items.length}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--ink-faded)' }}>
              Tipos de Objeto
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: '800', color: 'var(--gold)' }}>
              {totalValue}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--ink-faded)' }}>
              Cantidad Total
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <RPGBadge variant="success">Bien Organizado</RPGBadge>
          </div>
        </div>
      </RPGPanel>

      <RPGDivider />

      {/* ─── Armas y Armaduras ─── */}
      <RPGSection title="⚔️ Armas y Armaduras">
        <RPGGrid>
          {items
            .filter(
              (item) =>
                ['⚔️', '🛡️', '🏹', '🗡️'].includes(item.icon)
            )
            .map((item) => (
              <RPGSlot
                key={item.id}
                icon={item.icon}
                count={item.count}
                title={item.name}
              />
            ))}
        </RPGGrid>
      </RPGSection>

      <RPGDivider />

      {/* ─── Consumibles ─── */}
      <RPGSection title="🧪 Consumibles y Pociones">
        <RPGGrid>
          {items
            .filter((item) => ['🧪', '🏺', '🍷'].includes(item.icon))
            .map((item) => (
              <RPGSlot
                key={item.id}
                icon={item.icon}
                count={item.count}
                title={item.name}
              />
            ))}
        </RPGGrid>
      </RPGSection>

      <RPGDivider />

      {/* ─── Objetos Mágicos ─── */}
      <RPGSection title="✨ Objetos Mágicos">
        <RPGGrid>
          {items
            .filter(
              (item) =>
                ['🧙', '💎', '✨', '🔮'].includes(item.icon)
            )
            .map((item) => (
              <RPGSlot
                key={item.id}
                icon={item.icon}
                count={item.count}
                title={item.name}
              />
            ))}
        </RPGGrid>
      </RPGSection>

      <RPGDivider />

      {/* ─── Otros ─── */}
      <RPGSection title="📦 Varios">
        <RPGGrid>
          {items
            .filter(
              (item) =>
                ![
                  '⚔️',
                  '🛡️',
                  '🏹',
                  '🗡️',
                  '🧪',
                  '🏺',
                  '🍷',
                  '🧙',
                  '💎',
                  '✨',
                  '🔮'
                ].includes(item.icon)
            )
            .map((item) => (
              <RPGSlot
                key={item.id}
                icon={item.icon}
                count={item.count}
                title={item.name}
              />
            ))}
        </RPGGrid>
      </RPGSection>

      <RPGDivider />

      {/* ─── Notas ─── */}
      <RPGPanel variant="stone">
        <RPGPanel.Title>📝 Notas del Tesorero</RPGPanel.Title>
        <p>
          El inventario se actualiza después de cada sesión. Asegúrate de registrar
          todos los nuevos objetos encontrados y consumibles utilizados.
        </p>
      </RPGPanel>
    </RPGPage>
  );
}

SharedInventoryPage.displayName = 'SharedInventoryPage';
