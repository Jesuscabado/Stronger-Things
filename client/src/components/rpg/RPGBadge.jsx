/**
 * RPGBadge — Etiqueta pixelada con sombra dura
 *
 * Variants: default (oro), danger, success, magic
 *
 * Uso:
 *   <RPGBadge variant="danger">Peligroso</RPGBadge>
 */

export function RPGBadge({ children, variant = 'default', small = false, className = '', style }) {
  const variantClass = variant === 'default' ? '' : `rpg-badge--${variant}`;
  const sizeClass = small ? 'rpg-badge--small' : '';
  return (
    <span className={`rpg-badge ${variantClass} ${sizeClass} ${className}`.trim()} style={style}>
      {children}
    </span>
  );
}

RPGBadge.displayName = 'RPGBadge';
