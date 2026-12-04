import { useTheme } from "../../context/ThemeContext.jsx";
import { TOGGLE } from "./themeToggleArt.js";

function Pixels({ runs, className }) {
    return (
        <g className={className}>
            {runs.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height="1" style={{ fill: r.fill }} />)}
        </g>
    );
}

/** Interruptor pixel art: luna a la izquierda en oscuro, sol a la derecha en claro. */
export default function ThemeToggle() {
    const { isDark, toggleTheme } = useTheme();

    return (
        <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label="Modo oscuro"
            title={isDark ? "Pasar a Ancient Scroll Mode (día)" : "Pasar a Dungeon Mode (oscuro)"}
            className={`theme-toggle ${isDark ? "theme-toggle--night" : "theme-toggle--day"}`}
            onClick={toggleTheme}
        >
            <svg viewBox={`0 0 ${TOGGLE.width} ${TOGGLE.height}`} shapeRendering="crispEdges" aria-hidden="true">
                <g className="theme-toggle__night">
                    <Pixels runs={TOGGLE.night.track} />
                    <Pixels runs={TOGGLE.night.stars} className="theme-toggle__stars" />
                </g>
                <g className="theme-toggle__day">
                    <Pixels runs={TOGGLE.day.track} />
                    <Pixels runs={TOGGLE.day.stars} className="theme-toggle__stars" />
                </g>
                <g className="theme-toggle__knob">
                    <g className="theme-toggle__night">
                        <Pixels runs={TOGGLE.night.knob} />
                        <Pixels runs={TOGGLE.night.icon} className="theme-toggle__moon" />
                    </g>
                    <g className="theme-toggle__day">
                        <Pixels runs={TOGGLE.day.knob} />
                        <Pixels runs={TOGGLE.day.rays} className="theme-toggle__rays" />
                        <Pixels runs={TOGGLE.day.icon} />
                    </g>
                </g>
            </svg>
        </button>
    );
}
