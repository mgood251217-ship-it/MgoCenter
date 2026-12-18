import useTheme from "../../theme/useTheme";
import "./ThemeToggle.css";

export default function ThemeToggle() {
    const { theme, toggleTheme } = useTheme();
    const dark = theme === "dark";

    return (
        <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={dark ? "Gunakan mode terang" : "Gunakan mode gelap"}
            title={dark ? "Gunakan mode terang" : "Gunakan mode gelap"}
        >
            <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
            <span>{dark ? "Mode terang" : "Mode gelap"}</span>
        </button>
    );
}
