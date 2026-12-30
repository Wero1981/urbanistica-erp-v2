import { rdvUrbApiClient } from "../../../core/http/rdvUrbApiClient.js";

export const rdvUrbCatalogService = {
  async list(path, companyId, signal) {
    const rows = [];
    for (let page = 1; ; page++) {
      const { data } = await rdvUrbApiClient.get(`/v1/catalogs/${path}/`, { companyId, signal, params: { page } });
      rows.push(...(data.results ?? data));
      if (!data.next) return rows;
    }
  },
  async save(path, companyId, id, payload) {
    const url = `/v1/catalogs/${path}/`;
    const response = id
      ? await rdvUrbApiClient.patch(`${url}${id}/`, payload, { companyId })
      : await rdvUrbApiClient.post(url, payload, { companyId });
    return response.data;
  },
};
