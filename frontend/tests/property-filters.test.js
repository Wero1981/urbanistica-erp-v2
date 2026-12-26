import test from "node:test";
import assert from "node:assert/strict";
import { RDV_URB_EMPTY_PROPERTY_FILTERS, rdvUrbFilterProperties } from "../src/modules/properties/utils/rdvUrbFilterProperties.js";

const rows = [
  { property_type: 1, state: "Puebla", municipality: "Atlixco", land_area: "120.50", asset: { name: "Álamo" } },
  { property_type: 2, state: "México", municipality: "Toluca", land_area: null },
  { property_type: 1, state: "Puebla", municipality: "Puebla", land_area: 0 },
];
function filter(values) {
  return rdvUrbFilterProperties(rows, new Map([["1", "Casa"]]), { ...RDV_URB_EMPTY_PROPERTY_FILTERS, ...values });
}

test("Combina búsqueda, tipo, estado, municipio y límites inclusivos", () => {
  const result = filter({ search: "alamo", type: "1", state: "Puebla", municipality: "Atlixco", minimum: "120.5", maximum: "120.50" });
  assert.deepEqual(result.filtered, [rows[0]]);
  assert.deepEqual(result.municipalities.map(item => item.value), ["Atlixco", "Puebla"]);
  assert.deepEqual(filter({ type: "2", search: "casa" }).filtered, []);
});

test("Distingue superficie cero de datos ausentes y detecta rangos invertidos", () => {
  assert.deepEqual(filter({ maximum: "0" }).filtered, [rows[2]]);
  assert.equal(filter({ minimum: "20", maximum: "10" }).invalidRange, true);
  assert.deepEqual(filter({}).filtered, rows);
});
