/**
 * Tarjeta compacta de catálogo que abre una ficha con más información.
 * Toda la tarjeta se puede pulsar (también con Intro o Espacio) y lo indica con «Ver más ▸»
 * (solo la flecha si la tarjeta es estrecha).
 */
export default function DetailCard({ onClick, children }) {
    const onKeyDown = (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onClick();
    };
    return (
        <div className="scroll-card detail-card" role="button" tabIndex={0} aria-haspopup="dialog" onClick={onClick} onKeyDown={onKeyDown}>
            {children}
            <span className="detail-card__more" aria-hidden="true" title="Ver más">Ver más<i className="detail-card__arrow" /></span>
        </div>
    );
}
