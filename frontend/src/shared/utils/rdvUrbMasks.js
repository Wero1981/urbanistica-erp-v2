/**
 * Máscaras visuales de Urbanística ERP.
 *
 * Separan el formato de presentación del valor
 * utilizado para almacenar y enviar datos a la API.
 */

import {
  rdvUrbNormalizeText,
  rdvUrbNormalizeDigits,
  rdvUrbNormalizeUppercase,
  rdvUrbNormalizeRfc,
  rdvUrbNormalizeCurp,
  rdvUrbNormalizeVin,
} from "./rdvUrbNormalizers.js";

/**
 * Teléfono nacional mexicano.
 *
 * 4421234567 → (442) 123-4567
 */
export function rdvUrbMaskPhone(value) {
  const digits = rdvUrbNormalizeDigits(value);

  if (!digits) return "";

  if (digits.length <= 3) {
    return `(${digits}`;
  }

  if (digits.length <= 6) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  }

  return (
    `(${digits.slice(0, 3)}) ` +
    `${digits.slice(3, 6)}-${digits.slice(6)}`
  );
}

/**
 * Código postal.
 *
 * Conserva los ceros iniciales.
 */
export function rdvUrbMaskPostalCode(value) {
  return rdvUrbNormalizeDigits(value);
}

/**
 * Registro Federal de Contribuyentes.
 */
export function rdvUrbMaskRfc(value) {
  return rdvUrbNormalizeRfc(value);
}

/**
 * Clave Única de Registro de Población.
 */
export function rdvUrbMaskCurp(value) {
  return rdvUrbNormalizeCurp(value);
}

/**
 * CLABE interbancaria.
 *
 * Agrupa los dígitos en bloques de 3, 3, 11 y 1.
 */
export function rdvUrbMaskClabe(value) {
  const digits = rdvUrbNormalizeDigits(value);

  return [
    digits.slice(0, 3),
    digits.slice(3, 6),
    digits.slice(6, 17),
    digits.slice(17),
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Número de identificación vehicular.
 */
export function rdvUrbMaskVin(value) {
  return rdvUrbNormalizeVin(value);
}

/**
 * Texto en mayúsculas.
 */
export function rdvUrbMaskUppercase(value) {
  return rdvUrbNormalizeUppercase(value);
}

/**
 * Número entero.
 */
export function rdvUrbMaskInteger(value) {
  return rdvUrbNormalizeDigits(value);
}

/**
 * Agrega separadores de miles sin convertir
 * el valor a Number, conservando su precisión.
 */
export function rdvUrbFormatThousands(value) {
  return rdvUrbNormalizeText(value).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ","
  );
}

/**
 * Formato decimal.
 *
 * 1250.50 → 1,250.50
 */
export function rdvUrbMaskDecimal(value) {
  const text = rdvUrbNormalizeText(value);

  if (!text) return "";

  if (!/^\d+(?:\.\d*)?$/.test(text)) {
    return text;
  }

  const [integer, decimals] = text.split(".");

  const formatted = rdvUrbFormatThousands(integer);

  return decimals === undefined
    ? formatted
    : `${formatted}.${decimals}`;
}

/**
 * Formato monetario.
 *
 * 125000.5 → $125,000.50
 */
export function rdvUrbMaskCurrency(value, symbol = "$") {
  const text = rdvUrbNormalizeText(value);

  if (!text) return "";

  if (!/^\d+(?:\.\d{0,2})?$/.test(text)) {
    return text;
  }

  const [integer, decimals = ""] = text.split(".");

  return (
    `${symbol}${rdvUrbFormatThousands(integer)}` +
    `.${decimals.padEnd(2, "0")}`
  );
}

/**
 * Formato de porcentaje.
 *
 * 25.5 → 25.50 %
 */
export function rdvUrbMaskPercentage(value) {
  const text = rdvUrbNormalizeText(value);

  if (!text) return "";

  if (!/^\d+(?:\.\d{0,2})?$/.test(text)) {
    return text;
  }

  const [integer, decimals = ""] = text.split(".");

  return `${integer}.${decimals.padEnd(2, "0")} %`;
}

/**
 * Máscara progresiva para captura de fechas.
 *
 * 21122026 → 21/12/2026
 */
export function rdvUrbMaskDate(value) {
  const digits = rdvUrbNormalizeDigits(value);

  return [
    digits.slice(0, 2),
    digits.slice(2, 4),
    digits.slice(4),
  ]
    .filter(Boolean)
    .join("/");
}

/**
 * Convierte una fecha ISO a formato de presentación.
 *
 * 2026-12-21 → 21/12/2026
 */
export function rdvUrbMaskIsoDate(value) {
  const text = rdvUrbNormalizeText(value);

  if (!text) return "";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return text;
  }

  const [year, month, day] = text.split("-");

  return `${day}/${month}/${year}`;
}
