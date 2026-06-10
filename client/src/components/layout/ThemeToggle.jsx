import { useTheme } from "../../context/ThemeContext.jsx";

export default function ThemeToggle() {
    const { isDark, toggleTheme } = useTheme();

    return (
        <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={isDark ? "Activar Ancient Scroll Mode" : "Activar Dungeon Mode"}
            title={isDark ? "Ancient Scroll Mode" : "Dungeon Mode"}
        >
            <span className="theme-toggle__icon">
                {isDark ? "🔦" : "🏛️"}
            </span>
        </button>
    );
}
