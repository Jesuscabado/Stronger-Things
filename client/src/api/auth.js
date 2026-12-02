import { api } from "./client.js";
export const authApi = {
    toggleDM: (isDM) => api.patch("/api/auth/me/dm", { isDM }),
    setUiStyle: (uiStyle) => api.patch("/api/auth/me/style", { uiStyle }),
    register: (data) => api.post("/api/auth/register", data),
    login: (data) => api.post("/api/auth/login", data),
    me: () => api.get("/api/auth/me"),
    loginWithGoogle: (credential) => api.post("/api/auth/google", { credential }),
    deleteAccount: () => api.del("/api/auth/me"),
};
