/**
 * RPGSection — Sección dentro de una página RPG
 *
 * Uso:
 *   <RPGSection title="Inventario">
 *     <RPGGrid>...</RPGGrid>
 *   </RPGSection>
 */

export function RPGSection({ children, title, className = '' }) {
  return (
    <div className={`rpg-section ${className}`.trim()}>
      {title && <h2 className="rpg-section__title">{title}</h2>}
      {children}
    </div>
  );
}

RPGSection.displayName = 'RPGSection';
