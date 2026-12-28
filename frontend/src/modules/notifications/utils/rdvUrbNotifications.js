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

// La bandeja de empresa también puede incluir avisos globales de seguridad.
export function rdvUrbCompanyAlerts(rows, companyId) {
  if (!companyId) return [];
  const priorities = Object.keys(RDV_URB_PRIORITIES);
  return rows
    .filter(row => String(row.company_id) === String(companyId))
    .sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority));
}
