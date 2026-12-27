import { rdvUrbApiClient as api } from "../../../core/http/rdvUrbApiClient.js";

import { rdvUrbGetCompanies } from "../../companies/index.js";
import { rdvUrbMergeAlerts, rdvUrbMergeSummaries } from "../utils/rdvUrbNotifications.js";

async function batches(items, load) {
  const result = [];
  for (let i = 0; i < items.length; i += 4) {
    result.push(...await Promise.all(items.slice(i, i + 4).map(load)));
  }
  return result;
}

const root = "/notifications/";
const rules = id => root + (id ? `companies/${id}/` : "") + "rules/";

export const rdvUrbNotificationService = {
  async summary(signal) {
    const { companies } = await rdvUrbGetCompanies({ signal });
    const load = async companyId => (await api.get(root + "summary/", { companyId, signal })).data;
    const global = await load(undefined);
    return rdvUrbMergeSummaries(global, await batches(companies, company => load(company.id)));
  },
  async inbox(view, signal) {
    const { companies } = await rdvUrbGetCompanies({ signal });
    const pages = await batches(companies.length ? companies : [{}], company => this.list(company.id, view, signal));
    const rows = rdvUrbMergeAlerts(companies, pages);
    if (view === "history") rows.sort((a, b) => Date.parse(b.resolved_at) - Date.parse(a.resolved_at));
    return { companies, rows };
  },
  async list(companyId, view, signal) {
    const rows = [];
    const path = root + (view === "history" ? "history/" : "");
    for (let page = 1; ; page++) {
      const params = { page, snoozed: view === "snoozed" || undefined };
      const { data } = await api.get(path, { companyId, params, signal });
      rows.push(...data.results);
      if (!data.next) return rows;
    }
  },
  async readVisible(rows) {
    // El endpoint read-all también afectaría a seguridad al filtrar una empresa.
    await batches(rows.filter(row => row.unread), row => this.read(row.company_id, row.id));
  },
  read(companyId, id) {
    return api.post(root + `${id}/read/`, {}, { companyId });
  },
  snooze(companyId, id, days) {
    return api.post(root + `${id}/snooze/`, { days }, { companyId });
  },
  async rules(id, signal) {
    return (await api.get(rules(id), { signal })).data;
  },
  save(id, code, data) {
    return api.patch(rules(id) + code + "/", data);
  },
  restore(id, code) {
    return api.delete(rules(id) + code + "/");
  },
};
