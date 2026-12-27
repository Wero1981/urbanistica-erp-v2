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

import { RDV_URB_EMPTY_VEHICLE_FILTERS, rdvUrbFilterVehicles } from "../src/modules/properties/utils/rdvUrbFilterProperties.js";
import { rdvSortRows } from "../src/shared/utils/rdvSortRows.js";

test("Filtra vehículos por tipo, marca, estado, año y NIV completo", () => {
  const car = { vehicle_type: "Sedán", brand: "Marca", year: 2020, registration_state: "México", vin: "ABC123456XYZ" };
  const vehicles = [car, { ...car, year: null }, { ...car, brand: "Otra" }];
  const filters = { ...RDV_URB_EMPTY_VEHICLE_FILTERS, type: "Sedán", brand: "Marca", state: "México",
    search: "123456", minimum: "2020", maximum: "2020" };
  assert.deepEqual(rdvUrbFilterVehicles(vehicles, filters).filtered, [car]);
  assert.equal(rdvUrbFilterVehicles(vehicles, { ...filters, maximum: "2019" }).invalidRange, true);
  assert.equal(rdvUrbFilterVehicles(vehicles, { ...filters, state: "Otro" }).filtered.length, 0);
  assert.equal(rdvUrbFilterVehicles(vehicles, RDV_URB_EMPTY_VEHICLE_FILTERS).filtered.length, 3);
});

test("Ordena superficies decimales y códigos sin alterar la lista y deja los vacíos al final", () => {
  const data = [{ area: "1.9", id: 10 }, { area: null, id: 3 }, { area: "1.12", id: 2 }];
  const columns = [{ key: "area", numeric: true }, { key: "code", value: row => "COD-" + row.id }];
  const sorted = (key, direction) => rdvSortRows(data, { key, direction }, columns).map(row => row.id);
  assert.deepEqual(sorted("area", "ascending"), [2, 10, 3]);
  assert.deepEqual(sorted("area", "descending"), [10, 2, 3]);
  assert.deepEqual(sorted("code", "ascending"), [2, 3, 10]);
  assert.equal(data[0].id, 10);
});
