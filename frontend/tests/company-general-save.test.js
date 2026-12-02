import { test } from "node:test";
import assert from "node:assert/strict";
import { rdvUrbSaveCompanyGeneral } from "../src/modules/companies/utils/rdvUrbSaveCompanyGeneral.js";
import { rdvUrbCommitCompanyDocuments } from "../src/modules/companies/utils/rdvUrbCommitCompanyDocuments.js";

test("guarda empresa, domicilio y archivos con la misma empresa y en orden", async () => {
  const calls = [];
  await rdvUrbSaveCompanyGeneral({
    companyId: 7, form: { name: "Empresa" }, address: { street: "Uno" }, addressId: 9,
    updateCompany: async (id, form) => { calls.push(["company", id, form]); },
    addressService: { update: async (company, id, address) => { calls.push(["address", company, id, address]); return { id }; } },
    onAddressSaved: (id) => calls.push(["saved", id]),
    commitDocuments: async () => { calls.push(["documents"]); }, onStage() {},
  });
  assert.deepEqual(calls, [["company", 7, { name: "Empresa" }], ["address", 7, 9, { street: "Uno" }], ["saved", 9], ["documents"]]);
});

test("un fallo de adjunto conserva el domicilio creado para actualizarlo al reintentar", async () => {
  let addressId = null;
  let created = 0;
  let updated = 0;
  let fail = true;
  const options = {
    companyId: 3, form: {}, address: {}, updateCompany: async () => {},
    addressService: {
      create: async () => { created += 1; return { id: 42 }; },
      update: async (company, id) => { assert.equal(id, 42); updated += 1; return { id }; },
    },
    onAddressSaved: (id) => { addressId = id; },
    commitDocuments: async () => { if (fail) throw new Error("Certificado inválido"); }, onStage() {},
  };
  await assert.rejects(rdvUrbSaveCompanyGeneral({ ...options, addressId }), /Certificado/);
  assert.equal(addressId, 42);
  fail = false;
  await rdvUrbSaveCompanyGeneral({ ...options, addressId });
  assert.equal(created, 1);
  assert.equal(updated, 1);
});

test("un fallo de empresa impide guardar el domicilio y los archivos", async () => {
  await assert.rejects(rdvUrbSaveCompanyGeneral({
    updateCompany: async () => { throw new Error("Sin permiso"); },
    addressService: { create: () => assert.fail("No debe crear domicilio") },
    commitDocuments: () => assert.fail("No debe subir documentos"), onStage() {},
  }), /Sin permiso/);
});

test("un reintento sube sólo los archivos pendientes y aplica las bajas después", async () => {
  let pending = [{ document_type: "comprobante" }, { document_type: "fiel" }];
  let removals = [10];
  let fail = true;
  const calls = [];
  const options = {
    companyId: 7,
    service: {
      create: async (id, item) => {
        assert.equal(id, 7);
        calls.push(item.document_type);
        if (fail && item.document_type === "fiel") throw new Error("FIEL inválida");
        return { id: 20 };
      },
      remove: async (companyId, id) => { calls.push(`remove-${companyId}-${id}`); },
    },
    onCreated: (item) => { pending = pending.filter((candidate) => candidate !== item); },
    onRemoved: (id) => { removals = removals.filter((item) => item !== id); },
  };
  await assert.rejects(rdvUrbCommitCompanyDocuments({ ...options, pending, removals }), /FIEL/);
  assert.deepEqual(removals, [10]);
  assert.equal(pending.length, 1);
  fail = false;
  await rdvUrbCommitCompanyDocuments({ ...options, pending, removals });
  assert.deepEqual(calls, ["comprobante", "fiel", "fiel", "remove-7-10"]);
  assert.deepEqual(pending, []);
  assert.deepEqual(removals, []);
});
