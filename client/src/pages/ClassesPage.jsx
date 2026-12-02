import { useSearchParams } from "react-router-dom";
import PageIntro from "../components/layout/PageIntro.jsx";
import ClassGuide from "../components/character/ClassGuide.jsx";
import { BASIC_COMBAT, CLASS_GUIDE } from "../data/classGuide.js";
import { translateClass } from "../utils/dndLabels.js";

/** Guía de clases: qué hace cada una en combate y cómo interpretarla. */
export default function ClassesPage() {
    const [params, setParams] = useSearchParams();
    const wanted = params.get("clase");
    const current = CLASS_GUIDE[wanted] ? wanted : "Fighter";

    return (
        <div className="container">
            <PageIntro
                pageKey="classes"
                text="Un repaso de cada clase de D&D 5e: qué puede hacer en combate y consejos para interpretarla y jugarla mejor. Elige una clase para ver su guía."
            />
            <h1>Guía de clases</h1>

            <div className="class-picker" role="tablist" aria-label="Clases">
                {Object.keys(CLASS_GUIDE).map(c => (
                    <button
                        key={c}
                        type="button"
                        role="tab"
                        aria-selected={c === current}
                        className={`class-picker__btn${c === current ? " is-active" : ""}`}
                        onClick={() => setParams({ clase: c }, { replace: true })}
                    >
                        {translateClass(c)}
                    </button>
                ))}
            </div>

            <div className="scroll-card">
                <ClassGuide charClass={current} />
            </div>

            <div className="scroll-card">
                <h2>Qué puedes hacer en tu turno</h2>
                <ul className="class-guide__list">
                    {BASIC_COMBAT.turn.map(([n, t]) => <li key={n}><strong>{n}.</strong> {t}</li>)}
                </ul>
                <h3>Acciones básicas</h3>
                <ul className="class-guide__list">
                    {BASIC_COMBAT.actions.map(([n, t]) => <li key={n}><strong>{n}.</strong> {t}</li>)}
                </ul>
            </div>
        </div>
    );
}
