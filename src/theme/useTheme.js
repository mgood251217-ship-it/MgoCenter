import { useContext } from "react";
import ThemeContext from "./context";

export default function useTheme() {
    const context = useContext(ThemeContext);
    if (!context)
        throw new Error("useTheme harus dipakai di dalam ThemeProvider.");
    return context;
}
