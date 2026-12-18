export const THEME_KEY = "mgo_center_theme";

export function validTheme(value) {
    return value === "dark" || value === "light";
}

export function getSavedTheme() {
    try {
        const saved = localStorage.getItem(THEME_KEY);
        return validTheme(saved) ? saved : null;
    } catch {
        return null;
    }
}

export function getSystemTheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
}

export function getInitialTheme() {
    return getSavedTheme() || getSystemTheme();
}

export function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.bsTheme = theme;
}

export function saveTheme(theme) {
    try {
        localStorage.setItem(THEME_KEY, theme);
    } catch {
        return;
    }
}

applyTheme(getInitialTheme());
