/**
 * Validaciones compartidas de Urbanística ERP.
 *
 * Las funciones reciben valores normalizados y devuelven
 * true cuando el valor cumple con las reglas establecidas.
 */

import { rdvUrbNormalizeText } from "./rdvUrbNormalizers.js";

/**
 * Valida un teléfono nacional mexicano.
 */
export function rdvUrbValidatePhone(value) {
  return /^[0-9]{10}$/.test(rdvUrbNormalizeText(value));
}

/**
 * Valida un teléfono internacional en formato E.164.
 */
export function rdvUrbValidateInternationalPhone(value) {
  return /^\+[1-9][0-9]{1,14}$/.test(rdvUrbNormalizeText(value));
}

/**
 * Valida una fecha real del calendario.
 */
function rdvUrbValidateCalendarDate(year, month, day) {
  const date = new Date(0);

  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Valida la estructura y fecha del RFC.
 *
 * fisica: 13 caracteres.
 * moral: 12 caracteres.
 */
export function rdvUrbValidateRfc(value, personType = null) {
  const rfc = rdvUrbNormalizeText(value);

  const physicalPattern = /^[A-ZÑ&]{4}[0-9]{6}[A-Z0-9]{3}$/;
  const legalPattern = /^[A-ZÑ&]{3}[0-9]{6}[A-Z0-9]{3}$/;

  const physical = physicalPattern.test(rfc);
  const legal = legalPattern.test(rfc);

  if (personType === "fisica" && !physical) return false;
  if (personType === "moral" && !legal) return false;

  if (!physical && !legal) return false;

  const offset = physical ? 4 : 3;

  const year = Number(rfc.slice(offset, offset + 2));
  const month = Number(rfc.slice(offset + 2, offset + 4));
  const day = Number(rfc.slice(offset + 4, offset + 6));

  return (
    rdvUrbValidateCalendarDate(1900 + year, month, day) ||
    rdvUrbValidateCalendarDate(2000 + year, month, day)
  );
}

/**
 * Valida la estructura, fecha y dígito verificador de la CURP.
 */
export function rdvUrbValidateCurp(value) {
  const curp = rdvUrbNormalizeText(value);

  const pattern =
    /^[A-Z][AEIOUX][A-Z]{2}[0-9]{6}[HM](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[A-Z0-9][0-9]$/;

  if (!pattern.test(curp)) return false;

  const century = /^[0-9]$/.test(curp[16]) ? 1900 : 2000;

  const year = century + Number(curp.slice(4, 6));
  const month = Number(curp.slice(6, 8));
  const day = Number(curp.slice(8, 10));

  if (!rdvUrbValidateCalendarDate(year, month, day)) {
    return false;
  }

  const dictionary = "0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";

  let total = 0;

  for (let index = 0; index < 17; index++) {
    total += dictionary.indexOf(curp[index]) * (18 - index);
  }

  const checkDigit = (10 - (total % 10)) % 10;

  return checkDigit === Number(curp[17]);
}

/**
 * Valida un código postal mexicano.
 */
export function rdvUrbValidatePostalCode(value) {
  return /^[0-9]{5}$/.test(rdvUrbNormalizeText(value));
}

/**
 * Valida una CLABE interbancaria mexicana.
 */
export function rdvUrbValidateClabe(value) {
  const clabe = rdvUrbNormalizeText(value);

  if (!/^[0-9]{18}$/.test(clabe)) return false;

  const weights = [3, 7, 1];

  let total = 0;

  for (let index = 0; index < 17; index++) {
    const digit = Number(clabe[index]);
    const weight = weights[index % 3];

    total += (digit * weight) % 10;
  }

  const checkDigit = (10 - (total % 10)) % 10;

  return checkDigit === Number(clabe[17]);
}

/**
 * Valida un número de cuenta bancaria.
 */
export function rdvUrbValidateBankAccount(value) {
  return /^[0-9]{1,30}$/.test(rdvUrbNormalizeText(value));
}

/**
 * Valida un número de tarjeta mediante el algoritmo de Luhn.
 */
export function rdvUrbValidateCardNumber(value) {
  const card = rdvUrbNormalizeText(value);

  if (!/^[0-9]{13,19}$/.test(card)) return false;

  let total = 0;
  let double = false;

  for (let index = card.length - 1; index >= 0; index--) {
    let digit = Number(card[index]);

    if (double) {
      digit *= 2;

      if (digit > 9) {
        digit -= 9;
      }
    }

    total += digit;
    double = !double;
  }

  return total % 10 === 0;
}

/**
 * Valida el formato básico de un correo electrónico.
 */
export function rdvUrbValidateEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    rdvUrbNormalizeText(value)
  );
}

/**
 * Valida un NIV vehicular estándar.
 *
 * No admite las letras I, O y Q.
 */
export function rdvUrbValidateVin(value) {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(
    rdvUrbNormalizeText(value)
  );
}

/**
 * Valida un código de moneda de tres letras.
 */
export function rdvUrbValidateCurrencyCode(value) {
  return /^[A-Z]{3}$/.test(rdvUrbNormalizeText(value));
}

/**
 * Valida un año de fabricación vehicular.
 */
export function rdvUrbValidateVehicleYear(value) {
  const text = rdvUrbNormalizeText(value);

  if (!/^[0-9]{4}$/.test(text)) return false;

  const year = Number(text);
  const maximumYear = 2200;

  return year >= 1886 && year <= maximumYear;
}

/**
 * Valida un número entero no negativo.
 */
export function rdvUrbValidateInteger(value) {
  return /^[0-9]+$/.test(rdvUrbNormalizeText(value));
}

/**
 * Valida un número decimal no negativo.
 */
export function rdvUrbValidateDecimal(value, decimals = 2) {
  const text = rdvUrbNormalizeText(value);

  if (!Number.isInteger(decimals) || decimals < 0) {
    return false;
  }

  if (decimals === 0) {
    return rdvUrbValidateInteger(text);
  }

  const pattern = new RegExp(
    `^[0-9]+(?:\\.[0-9]{1,${decimals}})?$`
  );

  return pattern.test(text);
}

/**
 * Valida un porcentaje dentro del rango permitido.
 */
export function rdvUrbValidatePercentage(
  value,
  { min = 0, max = 100 } = {}
) {
  if (!rdvUrbValidateDecimal(value, 2)) return false;

  const percentage = Number(value);

  return percentage >= min && percentage <= max;
}

/**
 * Valida un importe monetario sin perder precisión.
 *
 * Por defecto admite hasta 14 dígitos enteros y dos decimales.
 */
export function rdvUrbValidateAmount(
  value,
  { allowZero = false, maxIntegerDigits = 14 } = {}
) {
  const text = rdvUrbNormalizeText(value);

  if (!rdvUrbValidateDecimal(text, 2)) return false;

  const [integer, decimals = ""] = text.split(".");

  const rdvUrbNormalizedInteger = integer.replace(/^0+(?=\d)/, "");

  if (rdvUrbNormalizedInteger.length > maxIntegerDigits) {
    return false;
  }

  const cents =
    BigInt(integer) * 100n +
    BigInt(decimals.padEnd(2, "0"));

  return allowZero ? cents >= 0n : cents > 0n;
}

/**
 * Valida una fecha en formato ISO: AAAA-MM-DD.
 */
export function rdvUrbValidateDate(value) {
  const text = rdvUrbNormalizeText(value);

  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(text)) {
    return false;
  }

  const [year, month, day] = text.split("-").map(Number);

  return year >= 1 && rdvUrbValidateCalendarDate(year, month, day);
}

/** Comparación exacta de decimales no negativos para límites de captura. */
export function rdvUrbCompareDecimal(left, right) {
  const parts = [left, right].map(value => String(value).split("."));
  const scale = Math.max(...parts.map(([, fraction = ""]) => fraction.length));
  const [a, b] = parts.map(([integer, fraction = ""]) => BigInt(integer + fraction.padEnd(scale, "0")));
  return a < b ? -1 : a > b ? 1 : 0;
}
