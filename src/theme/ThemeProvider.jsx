import { useCallback, useEffect, useMemo, useState } from "react";
import {
    applyTheme,
    getInitialTheme,
    getSavedTheme,
    getSystemTheme,
    saveTheme,
    THEME_KEY,
    validTheme,
} from "./theme";
import ThemeContext from "./context";

export default function ThemeProvider({ children }) {
    const [preference, setPreference] = useState(getSavedTheme);
    const [theme, setTheme] = useState(getInitialTheme);

    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    useEffect(() => {
        const media = window.matchMedia("(prefers-color-scheme: dark)");
        const handleChange = () => {
            if (!preference) setTheme(getSystemTheme());
        };
        media.addEventListener("change", handleChange);
        return () => media.removeEventListener("change", handleChange);
    }, [preference]);

    useEffect(() => {
        const handleStorage = (event) => {
            if (event.key !== THEME_KEY && event.key !== null) return;
            const next = validTheme(event.newValue) ? event.newValue : null;
            setPreference(next);
            setTheme(next || getSystemTheme());
        };
        window.addEventListener("storage", handleStorage);
        return () => window.removeEventListener("storage", handleStorage);
    }, []);

    const toggleTheme = useCallback(() => {
        const next = theme === "dark" ? "light" : "dark";
        setPreference(next);
        setTheme(next);
        saveTheme(next);
    }, [theme]);

    const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

    return (
        <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
    );
}
