import { rdvUrbApiClient } from "../http/rdvUrbApiClient.js";

// No enviar rutas completas, búsquedas ni datos de formularios.
async function report(path, companyId, data = {}) {
  try {
    const response = await rdvUrbApiClient.post(`/audit/${path}/`, data, { companyId, timeout: 3000 });
    return Number(response.headers["x-access-attempts"]) || null;
  } catch {
    // Una interrupción de la bitácora no debe bloquear la navegación ni la salida.
    console.warn("No se pudo registrar la actividad en la bitácora.");
  }
}

export const rdvUrbActivityService = {
  heartbeat: companyId => report("heartbeat", companyId),
  selectCompany: companyId => report("select-company", companyId),
  navigate: (destination, companyId) => report(`navigate/${destination}`, companyId),
  denied: (route, companyId) => report("denied", companyId, { route }),
  logout: companyId => report("logout", companyId),
};
