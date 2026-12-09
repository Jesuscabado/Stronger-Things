import { api } from "./client.js";

const base = "/api/maps";

export const mapsApi = {
    list:     ()                  => api.get(base),
    get:      (id)                => api.get(`${base}/${id}`),
    create:   (data)              => api.post(base, data),
    update:   (id, data)          => api.put(`${base}/${id}`, data),
    remove:   (id)                => api.del(`${base}/${id}`),
    generate: (prompt, options)   => api.post(`${base}/generate`, { prompt, options }),
    // Tokens guardados en la pestaña "Creados", comunes a todos los mapas
    templates:      ()            => api.get(`${base}/token-templates`),
    saveTemplate:   (token)       => api.post(`${base}/token-templates`, token),
    removeTemplate: (id)          => api.del(`${base}/token-templates/${id}`)
};
