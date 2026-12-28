import { rdvUrbCompanyAlerts } from "../utils/rdvUrbNotifications.js";
import { rdvUrbApiClient as api } from "../../../core/http/rdvUrbApiClient.js";

import { rdvUrbGetCompanies } from "../../companies/index.js";
const root = "/notifications/";
const rules = id => root + (id ? `companies/${id}/` : "") + "rules/";

export const rdvUrbNotificationService = {
  async summary(signal) {
    return (await api.get(root + "summary/", { params: { scope: "all" }, signal })).data;
  },
  async inbox(view, signal) {
    const [{ companies }, rows] = await Promise.all([rdvUrbGetCompanies({ signal }), this.list(view, signal)]);
    return { companies, rows };
  },
  async companyAlerts(companyId, signal) {
    const rows = await this.list("active", signal, companyId);
    return rdvUrbCompanyAlerts(rows, companyId);
  },
  async list(view, signal, companyId) {
    const rows = [];
    const path = root + (view === "history" ? "history/" : "");
    for (let page = 1; ; page++) {
      const params = { page, scope: companyId ? undefined : "all", scheduled: view === "scheduled" || undefined, snoozed: view === "snoozed" || undefined };
      const { data } = await api.get(path, { params, signal, companyId });
      rows.push(...data.results);
      if (!data.next) return rows;
    }
  },
  async readVisible(rows) {
    const ids = rows.filter(row => row.unread).map(row => row.id);
    for (let offset = 0; offset < ids.length; offset += 500) {
      await api.post(root + "read-all/", { ids: ids.slice(offset, offset + 500) }, { params: { scope: "all" } });
    }
  },
  create(companyId, data) {
    return api.post(root + "manual/", data, { companyId });
  },
  resolve(row, stop) {
    return api.post(root + `${row.id}/resolve/`, { stop }, { companyId: row.company_id });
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
