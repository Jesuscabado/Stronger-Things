/**
 * RPGPage — Estructura de página estilo menú RPG
 *
 * Uso:
 *   <RPGPage
 *     title="Gestión de Campañas"
 *     subtitle="Elige tu aventura"
 *   >
 *     <RPGSection title="Campañas Activas">
 *       ...
 *     </RPGSection>
 *   </RPGPage>
 */

export function RPGPage({ children, title, subtitle = '' }) {
  return (
    <div className="rpg-page">
      {title && (
        <div className="rpg-page__header">
          <h1 className="rpg-page__title">{title}</h1>
          {subtitle && <p className="rpg-page__subtitle">{subtitle}</p>}
        </div>
      )}
      {children}
    </div>
  );
}

RPGPage.displayName = 'RPGPage';
