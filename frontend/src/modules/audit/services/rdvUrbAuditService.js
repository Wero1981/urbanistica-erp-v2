import { rdvUrbApiClient } from "../../../core/http/rdvUrbApiClient.js";

export const rdvUrbAuditService = {
  async connections(params, signal) {
    return (await rdvUrbApiClient.get("/audit/connections/", { params, signal })).data;
  },
  async list(params, signal) {
    return (await rdvUrbApiClient.get("/audit/logs/", { params, signal })).data;
  },
};
