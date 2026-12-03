import { useTheme } from "../../context/ThemeContext.jsx";

// Iconos pixel art: cada "#" es un píxel. Toman el color del botón.
const TORCH = [
    ".....#.......",
    ".....##......",
    "....###......",
    "....####.#...",
    "...##.###....",
    "...#...##....",
    "...##..##....",
    "....#####....",
    ".............",
    "...#######...",
    "....#####....",
    ".....###.....",
    ".....###....."
];

const BAT = [
    ".............",
    ".............",
    "....#...#....",
    "#...#####...#",
    "##..#.#.#..##",
    "###.#####.###",
    "#############",
    "#############",
    "##.#######.##",
    "#...#.#.#...#",
    ".....#.#.....",
    ".............",
    "............."
];

function PixelIcon({ rows }) {
    return (
        <svg
            className="theme-toggle__icon"
            viewBox={`0 0 ${rows[0].length} ${rows.length}`}
            shapeRendering="crispEdges"
            fill="currentColor"
            aria-hidden="true"
        >
            {rows.flatMap((row, y) =>
                [...row].map((px, x) =>
                    px === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null
                )
            )}
        </svg>
    );
}

export default function ThemeToggle() {
    const { isDark, toggleTheme } = useTheme();

    return (
        <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={isDark ? "Activar Ancient Scroll Mode" : "Activar Dungeon Mode"}
            title={isDark ? "Ancient Scroll Mode" : "Dungeon Mode"}
        >
            {/* Muestra el modo al que se cambia: antorcha en oscuro, murciélago en claro */}
            <PixelIcon rows={isDark ? TORCH : BAT} />
        </button>
    );
}
