import axios from "axios";

const API_URL = (
    import.meta.env.VITE_API_URL || "https://api.mgood.my.id/api/center"
).replace(/\/+$/, "");

export class ApiError extends Error {
    constructor(message, status = 0) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

export function getToken() {
    const persistentToken = localStorage.getItem("mgo-center-token");
    if (persistentToken) return persistentToken;

    // Migrate a token created by older versions that used sessionStorage.
    const legacyToken = sessionStorage.getItem("mgo-center-token");
    if (legacyToken) localStorage.setItem("mgo-center-token", legacyToken);
    return legacyToken || "";
}

export function setToken(token) {
    localStorage.setItem("mgo-center-token", token);
    sessionStorage.removeItem("mgo-center-token");
}

export function clearToken() {
    localStorage.removeItem("mgo-center-token");
    sessionStorage.removeItem("mgo-center-token");
}

const http = axios.create({
    baseURL: API_URL,
    headers: { Accept: "application/json" },
});

http.interceptors.request.use((config) => {
    const token = getToken();
    if (!config.skipAuth && token)
        config.headers.set("Authorization", `Bearer ${token}`);
    delete config.skipAuth;
    return config;
});

http.interceptors.response.use(undefined, async (cause) => {
    const status = cause.response?.status || 0;
    if (status === 401) clearToken();

    let payload = cause.response?.data;
    if (typeof Blob !== "undefined" && payload instanceof Blob) {
        try {
            payload = JSON.parse(await payload.text());
        } catch {
            payload = null;
        }
    }
    const message =
        payload?.message ||
        (cause.response
            ? "Permintaan API Center gagal."
            : "API Center tidak dapat dihubungi.");
    return Promise.reject(new ApiError(message, status));
});

async function request(config) {
    const response = await http.request(config);
    const payload = response.data;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new ApiError("Respons API Center tidak valid.", response.status);
    }
    if (payload.success === false) {
        throw new ApiError(
            payload.message || "Permintaan API Center gagal.",
            response.status,
        );
    }
    return payload.data;
}

export const api = {
    login(usernames, password, recaptchaResponse = "") {
        return request({
            url: "/auth/login",
            method: "POST",
            skipAuth: true,
            data: {
                usernames,
                password,
                "g-recaptcha-response": recaptchaResponse,
            },
        });
    },
    session() {
        return request({ url: "/auth/session", method: "GET" });
    },
    logout() {
        return request({ url: "/auth/logout", method: "POST", data: {} });
    },
    post(path, body) {
        return request({ url: path, method: "POST", data: body });
    },
    put(path, body) {
        return request({ url: path, method: "PUT", data: body });
    },
    postForm(path, formData) {
        return request({ url: path, method: "POST", data: formData });
    },
    putForm(path, formData) {
        return request({ url: path, method: "PUT", data: formData });
    },
    postFormWithProgress(path, formData, onProgress) {
        return request({
            url: path,
            method: "POST",
            data: formData,
            onUploadProgress(event) {
                if (event.total)
                    onProgress?.(
                        Math.min(
                            100,
                            Math.floor((event.loaded / event.total) * 100),
                        ),
                    );
            },
        });
    },
    putFormWithProgress(path, formData, onProgress) {
        return request({
            url: path,
            method: "PUT",
            data: formData,
            onUploadProgress(event) {
                if (event.total)
                    onProgress?.(
                        Math.min(
                            100,
                            Math.floor((event.loaded / event.total) * 100),
                        ),
                    );
            },
        });
    },
    async download(path) {
        const response = await http.get(path, { responseType: "blob" });
        return response.data;
    },
    delete(path, body = {}) {
        return request({ url: path, method: "DELETE", data: body });
    },
    dashboard() {
        return request({ url: "/dashboard", method: "GET" });
    },
    get(path) {
        return request({ url: path, method: "GET" });
    },
};
