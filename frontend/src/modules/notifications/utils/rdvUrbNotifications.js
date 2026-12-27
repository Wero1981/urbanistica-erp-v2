export const RDV_URB_PRIORITIES = { critical: "Crítica", warning: "Advertencia", info: "Informativa" };
export const RDV_URB_FREQUENCIES = { once: "Una vez", daily: "Diaria", weekly: "Semanal", monthly: "Mensual" };
export const RDV_URB_MODULES = {
  companies: "Empresas", partners: "Socios", representatives: "Representantes legales",
  documents: "Documentación fiscal", properties: "Inmuebles", vehicles: "Vehículos", security: "Seguridad",
};

export function rdvUrbOptions(values) {
  return Object.entries(values).map(([value, label]) => ({ value, label }));
}

export function rdvUrbAlertTarget(row) {
  const id = row.object_id;
  if (row.module === "security") return "/administracion/auditoria";
  if (/^[1-9]\d*$/.test(id)) {
    if (row.module === "vehicles") return "/propiedades/vehiculos/" + id;
    if (row.module === "properties") return "/propiedades/inmuebles/" + id;
    if (row.model_name === "companies.companypartner") return "/datos/socios/" + id;
  }
  return "/datos";
}

export function rdvUrbAlertDate(value) {
  if (!value) return "—";
  if (value.length === 10) return value.split("-").reverse().join("/");
  return new Date(value).toLocaleString("es-MX", {
    timeZone: "America/Mexico_City", dateStyle: "short", timeStyle: "short",
  });
}

export function rdvUrbMergeAlerts(companies, batches) {
  const labels = new Map(companies.map(row => [row.id, row.trade_name || row.name]));
  const rows = new Map();
  for (const batch of batches) {
    for (const row of batch) {
      if (rows.has(row.id)) continue;
      const company = row.company_id == null ? "Global" : labels.get(row.company_id);
      if (company) rows.set(row.id, { ...row, company });
    }
  }
  const rank = Object.keys(RDV_URB_PRIORITIES);
  return [...rows.values()].sort((a, b) =>
    Number(b.unread) - Number(a.unread) || rank.indexOf(a.priority) - rank.indexOf(b.priority) || b.id - a.id);
}

// Cada resumen empresarial ya incluye el conteo de seguridad global.
export function rdvUrbMergeSummaries(global, summaries) {
  const result = {};
  for (const field of ["unread", "critical", "warning", "info"]) {
    const base = global[field] ?? 0;
    result[field] = summaries.reduce((sum, item) => sum + Math.max(0, (item[field] ?? 0) - base), base);
  }
  return result;
}
