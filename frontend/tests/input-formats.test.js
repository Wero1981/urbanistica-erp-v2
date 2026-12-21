import test from "node:test";
import assert from "node:assert/strict";
import * as n from "../src/shared/utils/rdvUrbNormalizers.js";
import * as v from "../src/shared/utils/rdvUrbValidators.js";
import * as m from "../src/shared/utils/rdvUrbMasks.js";
import { rdvUrbGetInputFormat as format, rdvUrbInputMessage as message, rdvUrbEditMaskedValue as edit, rdvUrbDeleteMaskedValue as remove } from "../src/shared/utils/rdvUrbInputFormats.js";
import { rdvUrbParseDate } from "../src/shared/utils/rdvUrbDate.js";

test("Vacíos opcionales, requeridos y texto con acentos", () => {
  for (const mask of ["text", "rfc", "curp", "phone", "postalCode", "clabe", "card", "bankAccount", "vin", "currency", "percentage", "decimal", "digits", "email", "date"]) {
    assert.equal(message("", format(mask)), "");
    assert.notEqual(message("", format(mask), { required: true }), "");
  }
  assert.equal(n.rdvUrbNormalizeText(null), "");
  assert.equal(n.rdvUrbNormalizeText("José Muñoz — Águila"), "José Muñoz — Águila");
  assert.notEqual(message("   ", format("text"), { required: true }), "");
});

test("Teléfonos nacionales e internacionales", () => {
  assert.equal(n.rdvUrbNormalizePhone("(442) 123-4567"), "4421234567");
  assert.equal(m.rdvUrbMaskPhone("4421234567"), "(442) 123-4567");
  assert.equal(message("+34911234567", format("phone")), "");
  for (const value of ["442", "+0123456789", "+1234567890123456", "442123456789"]) assert.notEqual(message(value, format("phone")), "");
});

test("RFC por tipo y fecha real", () => {
  assert.equal(n.rdvUrbNormalizeRfc("abc010101ab1"), "ABC010101AB1");
  assert.ok(v.rdvUrbValidateRfc("ABC010101AB1", "moral"));
  assert.ok(v.rdvUrbValidateRfc("ABCD000229AB1", "fisica"));
  for (const [value, type] of [["ABC010101AB1", "fisica"], ["ABCD010101AB1", "moral"], ["ABC010229AB1", "moral"], ["ABC011301AB1", "moral"]]) assert.equal(v.rdvUrbValidateRfc(value, type), false);
});

test("CURP estructura, siglo, fecha y verificador", () => {
  assert.ok(v.rdvUrbValidateCurp("GODE561231HDFRRN00"));
  for (const value of ["GODE561231HDFRRN08", "GODE560231HDFRRN09", "GODE561231HXXRRN09", "GODE561231HDFRRN0"]) assert.equal(v.rdvUrbValidateCurp(value), false);
});

test("Identificadores conservan ceros y verifican CLABE y Luhn", () => {
  assert.equal(n.rdvUrbNormalizePostalCode("06000"), "06000");
  assert.ok(v.rdvUrbValidatePostalCode("06000"));
  assert.equal(v.rdvUrbValidatePostalCode("6000"), false);
  assert.ok(v.rdvUrbValidateClabe("032180000118359719"));
  assert.equal(v.rdvUrbValidateClabe("032180000118359718"), false);
  assert.ok(v.rdvUrbValidateBankAccount("000123"));
  assert.equal(v.rdvUrbValidateBankAccount("1".repeat(31)), false);
  assert.ok(v.rdvUrbValidateCardNumber("4111111111111111"));
  assert.equal(v.rdvUrbValidateCardNumber("4111111111111112"), false);
});

test("Centavos exactos, límites y superficies", () => {
  assert.equal(n.rdvUrbNormalizeCents("150000"), "1500.00");
  assert.equal(n.rdvUrbNormalizeCents("$1,500.00"), "1500.00");
  assert.equal(m.rdvUrbMaskCurrency("99999999999999.99"), "$99,999,999,999,999.99");
  assert.equal(message("99999999999999.99", format("currency")), "");
  assert.notEqual(message("100000000000000.00", format("currency")), "");
  assert.notEqual(message("99999999999999.99", format("currency"), { max: "99999999999999.98" }), "");
  assert.equal(m.rdvUrbMaskPercentage("25.5"), "25.50 %");
  assert.notEqual(message("25.51", format("percentage"), { max: "25.50" }), "");
  assert.notEqual(message("0.00", format("percentage"), { min: "0.01" }), "");
  assert.equal(message("1500.25", format("decimal")), "");
  assert.notEqual(message("1500.251", format("decimal")), "");
  assert.equal(m.rdvUrbMaskDecimal("1500.25"), "1,500.25");
  assert.notEqual(message("32768", format("digits"), { max: "32767" }), "");
  for (const value of ["-1", "1e3", "NaN", "1.234"]) assert.equal(v.rdvUrbValidateDecimal(value), false);
});

test("Fechas reales, bisiestos y año cero", () => {
  assert.equal(m.rdvUrbMaskDate("21122026"), "21/12/2026");
  assert.equal(rdvUrbParseDate("29/02/2024"), "2024-02-29");
  for (const value of ["29/02/2023", "31/04/2026", "01/01/0000", "1/1/2026", "12/12/20266"]) assert.equal(rdvUrbParseDate(value), "");
  assert.ok(v.rdvUrbValidateDate("0001-01-01"));
});

test("NIV, placas y correo", () => {
  assert.ok(v.rdvUrbValidateVin("1HGCM82633A004352"));
  for (const value of ["1HGCM82633A00435I", "1HGCM82633A00435O", "1HGCM82633A00435Q", "123"]) assert.equal(v.rdvUrbValidateVin(value), false);
  assert.equal(n.rdvUrbNormalizeUppercase("ñab-123"), "ÑAB-123");
  assert.ok(v.rdvUrbValidateEmail("ana+erp@example.com"));
  assert.equal(v.rdvUrbValidateEmail("ana @example.com"), false);
});

test("Pegado, cursor intermedio y borrado junto a separadores", () => {
  const phone = format("phone");
  assert.deepEqual(edit("(442) 123-4567", 13, phone), { value: "4421234567", display: "(442) 123-4567", cursor: 13 });
  const deleted = remove("(442) 123-4567", 6, 6, true);
  assert.equal(edit(deleted.text, deleted.cursor, phone).value, "441234567");
  assert.equal(remove("(442) 123-4567", 9, 9, false).text, "(442) 123-567");
  assert.equal(edit("(442) 9123-4567", 7, phone).cursor, 7);
  const cleared = remove("$1,500.00", 0, 9, true);
  assert.equal(edit(cleared.text, cleared.cursor, format("currency")).value, "");
  assert.equal(edit("06000", 5, format("postalCode")).value, "06000");
  assert.notEqual(message(edit("123456", 6, format("postalCode")).value, format("postalCode")), "");
});
