/**
 * RPGSlot — Slot individual tipo inventario/misión (cuadrado pixelado)
 *
 * Usa:
 *   <RPGSlot icon="⚔️" count={5} onClick={handleClick} />
 *   <RPGSlot icon="📜" />
 */

export function RPGSlot({
  icon = '❓',
  count = null,
  onClick = null,
  title = '',
  className = ''
}) {
  return (
    <div
      className={`rpg-slot ${className}`.trim()}
      onClick={onClick}
      title={title}
    >
      <span className="rpg-slot__icon">{icon}</span>
      {count !== null && (
        <span className="rpg-slot__count">{count}</span>
      )}
    </div>
  );
}

RPGSlot.displayName = 'RPGSlot';
