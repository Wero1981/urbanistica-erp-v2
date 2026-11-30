/** Servicio de consulta al catálogo SEPOMEX compartido. */

import { rdvUrbApiClient } from "../../../core/http/rdvUrbApiClient.js";

export const rdvUrbLocationService = {
  /** Consulta estado, municipio y asentamientos de un código postal. */
  async getByPostalCode(postalCode, options = {}) {
    const code = String(postalCode).trim();
    if (!/^\d{5}$/.test(code)) {
      throw new Error("El código postal debe contener 5 dígitos.");
    }
    const { data } = await rdvUrbApiClient.get(
      `/locations/postal-codes/${code}/`,
      options,
    );
    return data;
  },
};
