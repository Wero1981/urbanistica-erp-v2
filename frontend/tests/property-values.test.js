import { test } from "node:test";
import assert from "node:assert/strict";
import { rdvUrbGetPropertyValues, rdvUrbPropertyPayload, rdvUrbPaymentTotal, rdvUrbHasPropertyDraft } from "../src/modules/properties/utils/rdvUrbPropertyValues.js";

test("el payload conserva detalles anteriores y excluye campos sin contrato", () => {
  const record = { id: 42, asset: { id: 5, name: " Casa ", code: "INM-000001", category: "property", status: "active" }, property_type: 3, physical_details: { custom: { old: true }, bedrooms: 4 } };
  const values = rdvUrbGetPropertyValues(record);
  values.seller = "No enviar";
  values.payments = [{ amount: "100" }];
  values.company = 999;
  const result = rdvUrbPropertyPayload(values);
  assert.deepEqual(result.asset, { name: "Casa", description: "" });
  assert.equal(result.property_type, 3);
  assert.deepEqual(result.physical_details, record.physical_details);
  for (const key of ["id", "company", "seller", "payments"]) assert.equal(key in result, false);
  assert.equal(result.land_area, null);
});

test("los pagos se suman sin pérdida de centavos incluso en totales grandes", () => {
  assert.equal(rdvUrbPaymentTotal([{ amount: "0.1" }, { amount: "0.20" }]), "0.30");
  assert.equal(rdvUrbPaymentTotal([{ amount: "9007199254740993.01" }, { amount: "0.99" }]), "9007199254740994.00");
  assert.equal(rdvUrbPaymentTotal([]), "0.00");
  assert.equal(rdvUrbPaymentTotal([{ amount: "" }, { amount: "-1" }, { amount: "1.001" }]), "0.00");
});

test("cualquier dato pendiente impide tratar el borrador como guardado", () => {
  assert.equal(rdvUrbHasPropertyDraft({ payments: [], seller: "", invoice: null }), false);
  assert.equal(rdvUrbHasPropertyDraft({ payments: [], seller: "Vendedor" }), true);
  assert.equal(rdvUrbHasPropertyDraft({ payments: [{ amount: "" }] }), true);
  assert.equal(rdvUrbHasPropertyDraft({ payments: [], invoice: { name: "factura.pdf" } }), true);
});
