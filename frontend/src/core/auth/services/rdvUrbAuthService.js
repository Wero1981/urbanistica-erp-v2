import { rdvUrbApiClient } from "../../http/rdvUrbApiClient.js";
import { rdvUrbSessionStore } from "./rdvUrbSessionStore.js";
import { rdvUrbGetRole } from "../../permissions/RDV_URB_ROLES.js";
async function rdvUrbGetCurrentUser() {
  const { data } = await rdvUrbApiClient.get('/auth/me/');
  if (!rdvUrbGetRole(data)) throw new Error('El usuario no tiene un rol global válido. Contacte al administrador.');
  return data;
}
async function rdvUrbLogin(username, password) {
  try {
    const { data } = await rdvUrbApiClient.post('/auth/login/', { username, password }, { public: true });
    if (typeof data.access !== 'string' || !data.access) throw new Error('Respuesta de autenticación inválida.');
    rdvUrbSessionStore.setToken(data.access);
    return await rdvUrbGetCurrentUser();
  } catch (error) { rdvUrbSessionStore.clearSession(); throw error; }
}

export const rdvUrbAuthService = {
  getCurrentUser: rdvUrbGetCurrentUser,
  login: rdvUrbLogin,
};
