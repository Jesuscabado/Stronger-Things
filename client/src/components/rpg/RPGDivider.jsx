/**
 * RPGDivider — Línea decorativa pixelada
 *
 * Uso:
 *   <RPGDivider />
 */

export function RPGDivider({ className = '' }) {
  return <hr className={`rpg-divider ${className}`.trim()} />;
}

RPGDivider.displayName = 'RPGDivider';
