import { rdvUrbApiClient } from "../../../core/http/rdvUrbApiClient.js";

export const rdvUrbAuditService = {
  async list(params, signal) {
    return (await rdvUrbApiClient.get("/audit/logs/", { params, signal })).data;
  },
};
