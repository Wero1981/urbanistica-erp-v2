import { rdvUrbApiClient as api } from "../../../core/http/rdvUrbApiClient.js";

const path = "/system-settings/";
export const rdvUrbSystemSettingsService = {
  async get(signal) {
    return (await api.get(path, { signal })).data;
  },
  async certificate() {
    return (await api.get(path, { params: { download: "ca" }, responseType: "blob" })).data;
  },
  async rename(name) {
    return (await api.patch(path, { name })).data;
  },
};
