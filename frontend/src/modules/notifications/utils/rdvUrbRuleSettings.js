export const RDV_URB_DAYS = { info_days: "Informativa", warning_days: "Advertencia", critical_days: "Crítica" };

export function rdvUrbRuleFields(rule, local) {
  const fields = ["frequency"];
  if (!rule.is_protected) fields.push("is_active", "priority");
  if (rule.code.endsWith("_EXPIRING")) fields.push(...Object.keys(RDV_URB_DAYS));
  if (["SECURITY_LOGIN_FAILED", "SECURITY_ACCESS_DENIED"].includes(rule.code)) fields.push("threshold");
  if (!local && !rule.is_protected) fields.push("recipient_roles");
  return fields;
}

export function rdvUrbRuleDraft(rule, local) {
  const source = local ? rule.overrides : rule;
  return Object.fromEntries(rdvUrbRuleFields(rule, local).map(key => [key, source[key] ?? ""]));
}

export function rdvUrbRulePayload(draft) {
  return Object.fromEntries(Object.entries(draft).map(([key, value]) => {
    if (key === "is_active") return [key, value === "" ? null : String(value) === "true"];
    if (key in RDV_URB_DAYS || key === "threshold") return [key, value === "" ? null : Number(value)];
    return [key, value];
  }));
}
