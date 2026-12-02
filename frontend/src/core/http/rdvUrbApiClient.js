import axios from 'axios';
import { rdvUrbSessionStore } from "../auth/services/rdvUrbSessionStore.js";
export const rdvUrbApiClient = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api', timeout: 15000 });
rdvUrbApiClient.interceptors.request.use((config) => {
  const token = rdvUrbSessionStore.getToken();
  if (token && !config.public) config.headers.Authorization = `Bearer ${token}`;
  // La empresa es explícita: las peticiones globales no heredan selecciones anteriores.
  if (config.companyId != null) config.headers['X-Company-ID'] = String(config.companyId);
  return config;
});
rdvUrbApiClient.interceptors.response.use((response) => response, (error) => {
  if (error.response?.status === 401 && !error.config?.public) {
    rdvUrbSessionStore.clearSession();
    window.dispatchEvent(new Event('session-expired'));
  }
  return Promise.reject(error);
});
export function rdvUrbApiError(error) {
  if (error.response?.status === 404) return 'Este servicio todavía no está disponible en V2.';
  if (error.response?.status === 403) return 'No tiene permiso para realizar esta operación.';
  const data = error.response?.data;
  if (data && typeof data === "object" && !(data instanceof Blob)) {
    const messages = (value) => typeof value === "string" ? value : Object.values(value ?? {}).map(messages).filter(Boolean).join(" ");
    const message = messages(data);
    if (message) return message;
  }
  return error.message || 'No fue posible conectar al servidor.';
}
