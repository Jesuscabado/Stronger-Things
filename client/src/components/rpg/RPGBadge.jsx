/**
 * RPGBadge — Etiqueta pixelada con sombra dura
 *
 * Variants: default (oro), danger, success, magic
 *
 * Uso:
 *   <RPGBadge variant="danger">Peligroso</RPGBadge>
 */

export function RPGBadge({ children, variant = 'default' }) {
  const variantClass = variant === 'default' ? '' : `rpg-badge--${variant}`;
  return (
    <span className={`rpg-badge ${variantClass}`.trim()}>
      {children}
    </span>
  );
}

RPGBadge.displayName = 'RPGBadge';
