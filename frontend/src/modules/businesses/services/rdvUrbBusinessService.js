import { rdvUrbApiClient, rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";

const rdvUrbBusinessPath = (id, suffix = "") => `/businesses/${encodeURIComponent(id)}/${suffix}`;

const rdvUrbMultipart = (values) => {
  const form = new FormData();
  Object.entries(values).forEach(([key, value]) => { if (value !== null && value !== undefined && value !== "") form.append(key, value); });
  return form;
};
export const rdvUrbBusinessService = {
 /**
 * Consulta el catálogo de tipos de negocios activos.
 */
async listTypes(companyId) {
  const rows = [];
  let page = 1;
  let next = true;

  while (next) {
    const { data } = await rdvUrbApiClient.get(
      "/business-types/",
      {
        companyId,
        params: { page },
      }
    );

    rows.push(...(data.results ?? data));

    next = Boolean(data.next);
    page += 1;
  }

    return rows;
  },

  async financeIndex(companyId) {
    return (await rdvUrbApiClient.get("/businesses/finance-index/", { companyId })).data;
  },
  async list(companyId, params) {
    const rows = [];
    let page = 1;
    let next = true;
    while (next) {
      const { data } = await rdvUrbApiClient.get("/businesses/", { companyId, params: { ...params, page } });
      rows.push(...(data.results ?? data));
      next = Boolean(data.next); page += 1;
    }
    return rows;
  },
  async get(companyId, id) { return (await rdvUrbApiClient.get(rdvUrbBusinessPath(id), { companyId })).data; },
  async save(companyId, id, payload) {
    return (await (id ? rdvUrbApiClient.patch(rdvUrbBusinessPath(id), payload, { companyId }) : rdvUrbApiClient.post("/businesses/", payload, { companyId }))).data;
  },
  async participations(companyId, id) { return (await rdvUrbApiClient.get(rdvUrbBusinessPath(id, "participations/"), { companyId })).data; },
  async participationSummary(companyId, id, date = null) {
  const { data } = await rdvUrbApiClient.get(
      rdvUrbBusinessPath(id, "participation-summary/"),
      {
        companyId,
        params: date ? { date } : {},
      },
    );

    return data;
  },
  async participate(companyId, id, payload) { return (await rdvUrbApiClient.post(rdvUrbBusinessPath(id, "participations/"), rdvUrbMultipart(payload), { companyId })).data; },
  async close(companyId, id, participationId, end_date) { return (await rdvUrbApiClient.patch(rdvUrbBusinessPath(id, `participations/${participationId}/`), { end_date }, { companyId })).data; },
  async distributions(companyId, id) { return (await rdvUrbApiClient.get(rdvUrbBusinessPath(id, "distributions/"), { companyId })).data; },
  async preview(companyId, id, payload) { return (await rdvUrbApiClient.post(rdvUrbBusinessPath(id, "preview/"), payload, { companyId })).data; },
  async distribute(companyId, id, payload) { return (await rdvUrbApiClient.post(rdvUrbBusinessPath(id, "distributions/"), payload, { companyId })).data; },
  async pay(companyId, id, allocationId, payload) { return (await rdvUrbApiClient.post(rdvUrbBusinessPath(id, `allocations/${allocationId}/payments/`), rdvUrbMultipart(payload), { companyId })).data; },
  async partnerSummary(companyId, partner) { return (await rdvUrbApiClient.get("/businesses/partner-summary/", { companyId, params: { partner } })).data; },
  async financialCategories(companyId, id) { return (await rdvUrbApiClient.get(rdvUrbBusinessPath(id, "financial-categories/"), { companyId, params: { include_inactive: true } })).data; },
  async createFinancialCategory(companyId, id, payload) { return (await rdvUrbApiClient.post(rdvUrbBusinessPath(id, "financial-categories/"), payload, { companyId })).data; },
  async updateFinancialCategory(companyId, id, categoryId, payload) {
    return (await rdvUrbApiClient.patch(rdvUrbBusinessPath(id, `financial-categories/${categoryId}/`), payload, { companyId })).data;
  },
  async periodCloses(companyId, id) {
    return (await rdvUrbApiClient.get(rdvUrbBusinessPath(id, "period-closes/"), { companyId })).data;
  },
  async movements(companyId, id, params = {}) { return (await rdvUrbApiClient.get(rdvUrbBusinessPath(id, "movements/"), { companyId, params })).data; },
  async createMovement(companyId, id, payload) { return (await rdvUrbApiClient.post(rdvUrbBusinessPath(id, "movements/"), rdvUrbMultipart(payload), { companyId })).data; },
  async cancelMovement(companyId, id, movementId) { return (await rdvUrbApiClient.post(rdvUrbBusinessPath(id, `movements/${movementId}/cancel/`), {}, { companyId })).data; },
  async financialSummary(companyId, id, params = {}) { return (await rdvUrbApiClient.get(rdvUrbBusinessPath(id, "financial-summary/"), { companyId, params })).data; },
  async closePeriod(companyId, id, payload) { return (await rdvUrbApiClient.post(rdvUrbBusinessPath(id, "period-closes/"), payload, { companyId })).data; },
  async download(companyId, id, suffix, filename) {
    const { data } = await rdvUrbApiClient.get(rdvUrbBusinessPath(id, suffix), { companyId, responseType: "blob" });
    const url = URL.createObjectURL(data);
    const link = document.createElement("a"); link.href = url; link.download = filename; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};

export function rdvUrbBusinessApiError(error) {
  return error.response?.status === 404 ? "El registro no existe en la empresa activa." : rdvUrbApiError(error);
}
