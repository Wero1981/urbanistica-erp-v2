import { test } from "node:test";
import assert from "node:assert/strict";
import { rdvUrbGetPropertyValues, rdvUrbPropertyPayload, rdvUrbPaymentTotal, rdvUrbHasPropertyDraft, rdvUrbPropertyRequest } from "../src/modules/properties/utils/rdvUrbPropertyValues.js";

test("el payload conserva detalles y excluye campos controlados por Django", () => {
  const record = { id: 42, asset: { id: 5, name: " Casa ", code: "INM-000001", category: "property", status: "active" }, property_type: 3, physical_details: "Cuatro recámaras.\nPatio interior." };
  const values = rdvUrbGetPropertyValues(record);
  values.company = 999;
  const result = rdvUrbPropertyPayload(values);
  assert.deepEqual(result.asset, { name: "Casa", description: "" });
  assert.equal(result.property_type, 3);
  assert.deepEqual(result.physical_details, record.physical_details);
  for (const key of ["id", "company"]) assert.equal(key in result, false);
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


test("la edición excluye tipo e identificador y permite vaciar detalles", () => {
  const values = rdvUrbGetPropertyValues({ asset: { name: "Rancho", code: "URBA-RANCH-0001" }, property_type: 3, physical_details: "Patio\nBodega" });
  const payload = rdvUrbPropertyPayload(values, { editing: true });
  assert.equal("property_type" in payload, false);
  assert.equal("code" in payload.asset, false);
  assert.equal(payload.physical_details, "Patio\nBodega");
  values.physical_details = "";
  assert.equal(rdvUrbPropertyPayload(values).physical_details, "");
});


test("los bloques y pagos preservan importes y documentos al consultar y editar", () => {
  const receipt = { id: 20, slot: "receipt-pay-1", name: "comprobante.pdf" };
  const record = {
    asset: { name: "Rancho" }, property_type: 1, cadastral_key: "CAT-123",
    acquisition_date: "2026-01-15", seller: "Vendedor", initial_value: "500000.25",
    deed_number: "D1", public_registry: "R1", notary_number: "12", notary_name: "Notario",
    payments: [{ id: "pay-1", method: "transfer", bank: "Banco", date: "2026-01-20", amount: "1250.50" }],
    documents: [receipt, { id: 21, slot: "deed_file", name: "escritura.pdf" }],
  };
  const values = rdvUrbGetPropertyValues(record);
  assert.deepEqual(values.payments[0].receipt, receipt);
  const payload = rdvUrbPropertyRequest(values, { editing: true });
  for (const key of ["cadastral_key", "acquisition_date", "seller", "initial_value", "deed_number", "public_registry", "notary_number", "notary_name", "payments"]) assert.deepEqual(payload[key], record[key]);
  assert.deepEqual(payload.document_changes, [{ slot: "cadastral_file", file: null }]);
  assert.equal("receipt" in payload.payments[0], false);
});

test("los archivos viajan junto con los datos y se distinguen de documentos ya guardados", async () => {
  const values = rdvUrbGetPropertyValues({ asset: { name: "Rancho" }, property_type: 1 });
  values.cadastral_file = new File(["%PDF-1.4 prueba"], "catastro.pdf", { type: "application/pdf" });
  values.payments = [{ id: "pay-1", method: "cash", bank: "Banco anterior", date: "2026-01-20", amount: "20.10", receipt: new File(["%PDF-1.4 recibo"], "recibo.pdf") }];
  const request = rdvUrbPropertyRequest(values);
  assert.ok(request instanceof FormData);
  const payload = JSON.parse(request.get("payload"));
  assert.equal(payload.payments[0].bank, "");
  assert.equal(payload.payments[0].amount, "20.10");
  assert.equal(payload.document_changes.length, 3);
  const receipt = payload.document_changes.find((document) => document.slot === "receipt-pay-1");
  assert.equal(request.get(receipt.file).name, "recibo.pdf");
  assert.equal(await request.get(receipt.file).text(), "%PDF-1.4 recibo");
  assert.equal("cadastral_file" in payload, false);
});

test("quitar documentos y pagos produce cambios explícitos sin reenviar archivos antiguos", () => {
  const values = rdvUrbGetPropertyValues({ asset: { name: "Rancho" }, property_type: 1, initial_value: "123.45", acquisition_date: "2026-01-01", documents: [{ id: 1, slot: "cadastral_file", name: "catastro.pdf" }], payments: [] });
  values.cadastral_file = null;
  values.initial_value = "";
  values.acquisition_date = "";
  const request = rdvUrbPropertyRequest(values, { editing: true });
  assert.equal(request.initial_value, null);
  assert.equal(request.acquisition_date, null);
  assert.deepEqual(request.payments, []);
  assert.deepEqual(request.document_changes, [{ slot: "cadastral_file", file: null }, { slot: "deed_file", file: null }]);
});
