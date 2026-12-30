import test from "node:test";
import assert from "node:assert/strict";
import {
  RDV_URB_CATALOGS, rdvUrbCatalogErrors, rdvUrbCatalogPayload, rdvUrbFilterCatalog,
} from "../src/modules/catalogs/utils/rdvUrbCatalog.js";
import { rdvUrbFilterProperties, RDV_URB_EMPTY_PROPERTY_FILTERS } from "../src/modules/properties/utils/rdvUrbFilterProperties.js";
import { rdvUrbGetPropertyValues, rdvUrbPropertyPayload } from "../src/modules/properties/utils/rdvUrbPropertyValues.js";

const [property, business, income, expense] = RDV_URB_CATALOGS;
const row = { id: 5, name: "Local céntrico", prefix: "LOC", code: "02", is_active: false };

test("Solo tipos y categorías. Las alertas mantienen su propio editor", () => {
  assert.deepEqual([...new Set(RDV_URB_CATALOGS.map(item => item.path))],
    ["property-types", "business-types", "financial-categories"]);
  assert.deepEqual([income.kind, expense.kind], ["income", "expense"]);
});

test("Normaliza nombres y protege claves durante la edición", () => {
  const data = { name: "  Nueva  bodega ", code: "nuevo", prefix: "bod" };
  assert.deepEqual(rdvUrbCatalogPayload(property, data, false), { name: "Nueva bodega", code: "nuevo", prefix: "BOD" });
  assert.deepEqual(rdvUrbCatalogPayload(income, data, false), { name: "Nueva bodega", kind: "income" });
  for (const catalog of RDV_URB_CATALOGS) {
    assert.deepEqual(rdvUrbCatalogPayload(catalog, data, true), { name: "Nueva bodega" });
  }
});

test("Bloquea duplicados inactivos, formatos incorrectos y prefijos reservados", () => {
  assert.deepEqual(Object.keys(rdvUrbCatalogErrors(property, row, [row])), ["name", "code", "prefix"]);
  assert.ok(rdvUrbCatalogErrors(property, { ...row, prefix: "VEH" }, []).prefix);
  assert.ok(rdvUrbCatalogErrors(business, { name: "", code: "in válido" }, []).code);
  assert.deepEqual(rdvUrbCatalogErrors(property, row, [row], row.id), {});
});

test("Busca sin acentos y filtra por estado", () => {
  assert.deepEqual(rdvUrbFilterCatalog([row], "centrico", "false"), [row]);
  assert.deepEqual(rdvUrbFilterCatalog([row], "02", "true"), []);
});

test("El inmueble conserva su tipo histórico aunque se retire del selector", () => {
  const record = { property_type: row.id, property_type_name: row.name };
  const result = rdvUrbFilterProperties([record], new Map(), { ...RDV_URB_EMPTY_PROPERTY_FILTERS, search: "centrico" });
  assert.deepEqual(result.filtered, [record]);
  const values = rdvUrbGetPropertyValues(record);
  assert.equal(values.property_type, "5");
  assert.equal("property_type" in rdvUrbPropertyPayload(values, { editing: true }), false);
});
