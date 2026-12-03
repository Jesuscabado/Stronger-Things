import { CLASS_GUIDE } from "../../data/classGuide.js";
import { translateClass } from "../../utils/dndLabels.js";

/** Ficha-resumen de una clase: qué hace en combate y consejos de rol y tácticos. */
export default function ClassGuide({ charClass, compact = false }) {
    const guide = CLASS_GUIDE[charClass];
    if (!guide) return <p className="empty">No hay guía para esta clase.</p>;

    return (
        <article className={`class-guide${compact ? " class-guide--compact" : ""}`}>
            <header className="class-guide__head">
                <h2 className="class-guide__title">{translateClass(charClass)}</h2>
                <p className="class-guide__tagline">{guide.tagline}</p>
                <dl className="class-guide__facts">
                    <div><dt>Dado de golpe</dt><dd>{guide.hitDie}</dd></div>
                    <div><dt>Atributos clave</dt><dd>{guide.key}</dd></div>
                    <div><dt>Papel</dt><dd>{guide.role}</dd></div>
                </dl>
            </header>

            <section>
                <h3>En combate</h3>
                <ul className="class-guide__list">
                    {guide.combat.map(c => (
                        <li key={c.name}><strong>{c.name}.</strong> {c.text}</li>
                    ))}
                </ul>
            </section>

            <div className="class-guide__cols">
                <section>
                    <h3>Consejos para interpretarla</h3>
                    <ul className="class-guide__list">
                        {guide.roleplay.map(t => <li key={t}>{t}</li>)}
                    </ul>
                </section>
                <section>
                    <h3>Consejos tácticos</h3>
                    <ul className="class-guide__list">
                        {guide.tactics.map(t => <li key={t}>{t}</li>)}
                    </ul>
                </section>
            </div>
        </article>
    );
}
