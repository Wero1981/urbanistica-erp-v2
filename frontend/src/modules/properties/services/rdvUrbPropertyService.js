/** Peticiones del módulo de inmuebles. */

import { rdvUrbApiClient } from "../../../core/http/rdvUrbApiClient.js";

/** Convierte errores DRF, incluidos errores de campos, en texto visible. */
export function rdvUrbPropertyApiError(error) {
  const data = error.response?.data;
  if (typeof data?.detail === "string") return data.detail;
  if (data && typeof data === "object") {
    const messages = [];
    const collect = (value) => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") Object.values(value).forEach(collect);
      else if (value != null) messages.push(String(value));
    };
    collect(data);
    if (messages.length) return messages.join(" ");
  }
  return error.message || "No fue posible completar la operación.";
}

function rdvUrbNormalizePropertyRecords(data) {
  return Array.isArray(data) ? data : (data?.results ?? []);
}

async function rdvUrbListAllPropertyRecords(path, companyId) {
  const records = [];
  let page = 1;
  let next = true;
  while (next && page <= 100) {
    const { data } = await rdvUrbApiClient.get(path, {
      params: { page },
      companyId,
    });
    records.push(...rdvUrbNormalizePropertyRecords(data));
    next = Boolean(data?.next);
    page += 1;
  }
  return records;
}

export const rdvUrbPropertyService = {
  list: (companyId) => rdvUrbListAllPropertyRecords("/properties/properties/", companyId),
  listTypes: (companyId) => rdvUrbListAllPropertyRecords("/properties/types/", companyId),

  async get(companyId, id) {
    const { data } = await rdvUrbApiClient.get(
      `/properties/properties/${encodeURIComponent(id)}/`,
      { companyId },
    );
    return data;
  },

  async create(companyId, payload) {
    const { data } = await rdvUrbApiClient.post(
      "/properties/properties/",
      payload,
      { companyId },
    );
    return data;
  },

  async update(companyId, id, payload) {
    const { data } = await rdvUrbApiClient.patch(
      `/properties/properties/${encodeURIComponent(id)}/`,
      payload,
      { companyId },
    );
    return data;
  },

  async downloadDocument(companyId, id, documentId) {
    try {
      const { data } = await rdvUrbApiClient.get(
        `/properties/properties/${encodeURIComponent(id)}/documents/${encodeURIComponent(documentId)}/download/`,
        { companyId, responseType: "blob" },
      );
      return data;
    } catch (error) {
      if (error.response?.data instanceof Blob) {
        try { error.response.data = JSON.parse(await error.response.data.text()); }
        catch { throw new Error("No fue posible descargar el documento."); }
      }
      throw error;
    }
  },

  async remove(companyId, id) {
    await rdvUrbApiClient.delete(
      `/properties/properties/${encodeURIComponent(id)}/`,
      { companyId },
    );
  },
};
