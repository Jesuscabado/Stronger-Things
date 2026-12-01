/**
 * RPGPanel — Panel reutilizable con estética RPG de pergamino/piedra/madera
 *
 * Variants: default (pergamino), stone, wood, magic, danger, success
 *
 * Uso:
 *   <RPGPanel variant="wood">
 *     <RPGPanel.Title>Título del Panel</RPGPanel.Title>
 *     Contenido...
 *   </RPGPanel>
 */

export function RPGPanel({ children, variant = 'default', className = '' }) {
  const variantClass = variant === 'default' ? '' : `rpg-panel--${variant}`;
  return (
    <div className={`rpg-panel ${variantClass} ${className}`.trim()}>
      {children}
    </div>
  );
}

RPGPanel.Title = function RPGPanelTitle({ children }) {
  return <h3 className="rpg-panel__title">{children}</h3>;
};

RPGPanel.displayName = 'RPGPanel';
RPGPanel.Title.displayName = 'RPGPanel.Title';
