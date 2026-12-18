import { useEffect, useMemo, useState } from "react";
import { api, clearToken, getToken, setToken } from "../api/axios";
import AuthContext from "./context";

export function AuthProvider({ children }) {
    const [administrator, setAdministrator] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;

        async function restoreSession() {
            if (!getToken()) {
                setLoading(false);
                return;
            }

            try {
                const data = await api.session();
                if (active) setAdministrator(data.administrator);
            } catch {
                clearToken();
            } finally {
                if (active) setLoading(false);
            }
        }

        restoreSession();
        return () => {
            active = false;
        };
    }, []);

    async function login(usernames, password, recaptchaResponse = "") {
        const data = await api.login(usernames, password, recaptchaResponse);
        setToken(data.token);
        setAdministrator(data.administrator);
        return data.administrator;
    }

    async function logout() {
        try {
            await api.logout();
        } finally {
            clearToken();
            setAdministrator(null);
        }
    }

    const value = useMemo(
        () => ({
            administrator,
            loading,
            login,
            logout,
            authenticated: Boolean(administrator),
        }),
        [administrator, loading],
    );

    return (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );
}
