/** API de registros y relaciones empresariales. */

import { rdvUrbApiClient } from "../../../core/http/rdvUrbApiClient.js";

/** Normaliza respuestas paginadas de DRF. */
function rdvUrbNormalizeCompanyRecords(data) {
  return Array.isArray(data) ? data : (data?.results ?? []);
}

async function rdvUrbListCompanyRecords(resource, companyId) {
  const records = [];
  let page = 1;
  let next = true;
  while (next && page <= 100) {
    const { data } = await rdvUrbApiClient.get(`/${resource}/`, {
      params: { company: companyId, page },
      companyId,
    });
    records.push(...rdvUrbNormalizeCompanyRecords(data));
    next = Boolean(data?.next);
    page += 1;
  }
  return records;
}

async function rdvUrbCreateCompanyRecord(resource, companyId, payload) {
  const { data } = await rdvUrbApiClient.post(
    `/${resource}/`,
    { ...payload, company: companyId },
    { companyId },
  );
  return data;
}

async function rdvUrbUpdateCompanyRecord(resource, companyId, id, payload) {
  const { data } = await rdvUrbApiClient.patch(
    `/${resource}/${encodeURIComponent(id)}/`,
    payload,
    { companyId },
  );
  return data;
}

async function rdvUrbRemoveCompanyRecord(resource, companyId, id) {
  await rdvUrbApiClient.delete(`/${resource}/${encodeURIComponent(id)}/`, { companyId });
}

/** Construye un CRUD acotado a la empresa activa. */
function rdvUrbCreateCompanyCrud(resource) {
  return {
    get: async (companyId, id) => (await rdvUrbApiClient.get(`/${resource}/${encodeURIComponent(id)}/`, { companyId })).data,
    list: (companyId) => rdvUrbListCompanyRecords(resource, companyId),
    create: (companyId, payload) => rdvUrbCreateCompanyRecord(resource, companyId, payload),
    update: (companyId, id, payload) => rdvUrbUpdateCompanyRecord(resource, companyId, id, payload),
    remove: (companyId, id) => rdvUrbRemoveCompanyRecord(resource, companyId, id),
  };
}

export const rdvUrbCompanyAddressService =
  rdvUrbCreateCompanyCrud("company-addresses");

export const rdvUrbCompanyPartnerService =
  rdvUrbCreateCompanyCrud("company-partners");

export const rdvUrbCompanyRepresentativeService =
  rdvUrbCreateCompanyCrud("company-representatives");

export const rdvUrbCompanyBankAccountService =
  rdvUrbCreateCompanyCrud("company-bank-accounts");


export const rdvUrbCompanyDataService = {
  addresses: rdvUrbCompanyAddressService,
  partners: rdvUrbCompanyPartnerService,
  representatives: rdvUrbCompanyRepresentativeService,
  bankAccounts: rdvUrbCompanyBankAccountService,
};

export function rdvUrbCompanyRelationService(kind) {
  return kind === "partner" ? rdvUrbCompanyDataService.partners : rdvUrbCompanyDataService.representatives;
}

/** Adjuntos privados: las descargas conservan JWT y empresa explícita. */
export const rdvUrbCompanyDocumentService = {
  list: (companyId) => rdvUrbListCompanyRecords("company-documents", companyId),
  async create(companyId, { file, document_type, representative, partner, title }) {
    const payload = new FormData();
    payload.append("company", companyId);
    payload.append("file", file);
    payload.append("document_type", document_type);
    payload.append("title", title);
    if (partner != null) payload.append("partner", partner);
    if (representative != null) payload.append("representative", representative);
    const { data } = await rdvUrbApiClient.post("/company-documents/", payload, { companyId });
    return data;
  },
  remove: (companyId, id) => rdvUrbRemoveCompanyRecord("company-documents", companyId, id),
  async download(companyId, id) {
    const { data } = await rdvUrbApiClient.get(`/company-documents/${encodeURIComponent(id)}/download/`, { companyId, responseType: "blob" });
    return data;
  },
};
