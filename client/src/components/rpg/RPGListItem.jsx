/**
 * RPGListItem — Fila de lista con icono, título, descripción
 *
 * Uso:
 *   <RPGListItem
 *     icon="🗺️"
 *     title="La Cueva del Dragón"
 *     description="Nivel recomendado: 5"
 *     onClick={handleClick}
 *   />
 */

export function RPGListItem({
  icon = '❓',
  title,
  description = '',
  onClick = null,
  className = ''
}) {
  return (
    <div
      className={`rpg-list-item ${className}`.trim()}
      onClick={onClick}
    >
      <div className="rpg-list-item__icon">{icon}</div>
      <div className="rpg-list-item__content">
        <div className="rpg-list-item__title">{title}</div>
        {description && (
          <div className="rpg-list-item__description">{description}</div>
        )}
      </div>
    </div>
  );
}

RPGListItem.displayName = 'RPGListItem';
