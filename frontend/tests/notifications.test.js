import test from "node:test";
import assert from "node:assert/strict";
import { rdvUrbRuleDraft, rdvUrbRulePayload } from "../src/modules/notifications/utils/rdvUrbRuleSettings.js";
import { rdvUrbAlertDate, rdvUrbAlertTarget, rdvUrbMergeAlerts, rdvUrbMergeSummaries } from "../src/modules/notifications/utils/rdvUrbNotifications.js";

test("Preserva desactivación, herencia y cero días sin enviar roles por empresa", () => {
  const rule = { code: "FIEL_EXPIRING", overrides: { is_active: false, critical_days: 0, info_days: 90 } };
  const draft = rdvUrbRuleDraft(rule, true);
  assert.deepEqual(rdvUrbRulePayload(draft), {
    frequency: "", is_active: false, priority: "", critical_days: 0, warning_days: null, info_days: 90,
  });
  assert.equal(rdvUrbRulePayload({ is_active: "" }).is_active, null);
});

test("Seguridad solo permite frecuencia y umbral cuando corresponde", () => {
  const rule = { code: "SECURITY_LOGIN_FAILED", frequency: "once", is_protected: true, threshold: 5 };
  assert.deepEqual(rdvUrbRuleDraft(rule, false), { frequency: "once", threshold: 5 });
  assert.deepEqual(rdvUrbRuleDraft({ ...rule, code: "SECURITY_LOGOUT" }, false), { frequency: "once" });
});

test("Respeta la fecha civil y abre solo registros identificados", () => {
  assert.equal(rdvUrbAlertDate("2026-12-26"), "26/12/2026");
  assert.equal(rdvUrbAlertTarget({ module: "properties", object_id: "4" }), "/propiedades/inmuebles/4");
  assert.equal(rdvUrbAlertTarget({ module: "partners", model_name: "companies.company", object_id: "4" }), "/datos");
});

test("El centro global identifica empresas y no repite los avisos de seguridad", () => {
  const security = { id: 9, module: "security", company_id: null, priority: "critical", unread: true };
  const companies = [{ id: 1, name: "Uno" }, { id: 2, name: "Dos" }];
  const batches = companies.map(({ id }) => [
    security, { id, company_id: id, priority: "warning", unread: true },
  ]);
  const rows = rdvUrbMergeAlerts(companies, batches);
  assert.deepEqual(rows.map(row => row.company), ["Global", "Dos", "Uno"]);
  const global = { critical: 1, unread: 1 };
  const local = { critical: 1, warning: 1, unread: 2 };
  assert.deepEqual(rdvUrbMergeSummaries(global, [local, local]), { critical: 1, warning: 2, unread: 3, info: 0 });
  assert.equal(rdvUrbAlertTarget(security), "/administracion/auditoria");
});
