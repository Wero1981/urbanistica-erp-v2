/**
 * Servicio de consulta del dashboard ejecutivo.
 */

import {
  rdvUrbApiClient,
  rdvUrbApiError,
} from "../../../core/http/rdvUrbApiClient.js";


export const rdvUrbDashboardService = {

  /**
   * Consulta los indicadores de la empresa activa.
   */
  async getSummary(companyId, period, signal) {

    const { data } = await rdvUrbApiClient.get(
      "/dashboard/summary/",
      {
        companyId,
        signal,
        params: {
          start_date: period.startDate,
          end_date: period.endDate,
        },
      }
    );

    return data;
  },
};


export function rdvUrbDashboardApiError(error) {
  return rdvUrbApiError(error);
}
