/**
 * RPGGrid — Grilla de slots estilo inventario RPG
 *
 * Uso:
 *   <RPGGrid compact>
 *     {items.map((item) => (
 *       <RPGSlot key={item.id} icon={item.icon} count={item.count} />
 *     ))}
 *   </RPGGrid>
 */

export function RPGGrid({ children, compact = false, className = '' }) {
  const gridClass = compact ? 'rpg-grid--compact' : '';
  return (
    <div className={`rpg-grid ${gridClass} ${className}`.trim()}>
      {children}
    </div>
  );
}

RPGGrid.displayName = 'RPGGrid';
