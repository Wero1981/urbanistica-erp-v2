import { rdvUrbApiClient } from "../../../core/http/rdvUrbApiClient.js";

const path = "/auth/role-permissions/";
export const rdvUrbRoleService = {
  async load(signal) {
    return (await rdvUrbApiClient.get(path, { signal })).data;
  },
  async save({ capturista, consulta }) {
    return (await rdvUrbApiClient.put(path, { capturista, consulta })).data;
  },
};
