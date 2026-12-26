import { rdvUrbApiClient } from "../../../core/http/rdvUrbApiClient.js";

// Los usuarios son globales. El cliente agrega el JWT sin enviar una empresa.
export const rdvUrbUserService = {
  async list(signal) {
    const users = [];
    for (let page = 1; ; page++) {
      const { data } = await rdvUrbApiClient.get("/users/", { params: { page }, signal });
      users.push(...(Array.isArray(data) ? data : data.results));
      if (!data.next) return users;
    }
  },
  async save(id, values) {
    const response = id == null
      ? await rdvUrbApiClient.post("/users/", values)
      : await rdvUrbApiClient.patch(`/users/${encodeURIComponent(id)}/`, values);
    return response.data;
  },
  async deactivate(id) {
    await rdvUrbApiClient.delete(`/users/${encodeURIComponent(id)}/`);
  },
};
