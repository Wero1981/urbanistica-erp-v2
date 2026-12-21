/**
 * Funciones compartidas para normalizar los datos de captura.
 *
 * No aplican formatos visuales ni realizan validaciones.
 * Preparan los valores para su almacenamiento y envío a la API.
 */

/**
 * Convierte un valor a texto.
 */
export function rdvUrbNormalizeText(value) {
  return String(value ?? "");
}

/**
 * Conserva únicamente los dígitos del 0 al 9.
 * Mantiene los ceros iniciales.
 */
export function rdvUrbNormalizeDigits(value) {
  return rdvUrbNormalizeText(value).replace(/[^0-9]/g, "");
}

/**
 * Convierte el texto a mayúsculas.
 */
export function rdvUrbNormalizeUppercase(value) {
  return rdvUrbNormalizeText(value).toUpperCase();
}

/**
 * Elimina espacios exteriores y espacios consecutivos.
 */
export function rdvUrbNormalizeSpaces(value) {
  return rdvUrbNormalizeText(value)
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Normaliza el Registro Federal de Contribuyentes.
 */
export function rdvUrbNormalizeRfc(value) {
  return rdvUrbNormalizeUppercase(value)
    .replace(/[^A-Z0-9Ñ&]/g, "");
}

/**
 * Normaliza la Clave Única de Registro de Población.
 */
export function rdvUrbNormalizeCurp(value) {
  return rdvUrbNormalizeUppercase(value)
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * Normaliza el código postal.
 */
export function rdvUrbNormalizePostalCode(value) {
  return rdvUrbNormalizeDigits(value);
}

/**
 * Normaliza la CLABE interbancaria.
 */
export function rdvUrbNormalizeClabe(value) {
  return rdvUrbNormalizeDigits(value);
}

/**
 * Normaliza el número de identificación vehicular.
 */
export function rdvUrbNormalizeVin(value) {
  return rdvUrbNormalizeUppercase(value)
    .replace(/[^A-HJ-NPR-Z0-9]/g, "");
}

/**
 * Elimina espacios exteriores del correo electrónico.
 */
export function rdvUrbNormalizeEmail(value) {
  return rdvUrbNormalizeText(value).trim();
}

/**
 * Normaliza el código de moneda.
 */
export function rdvUrbNormalizeCurrencyCode(value) {
  return rdvUrbNormalizeUppercase(value)
    .replace(/[^A-Z]/g, "");
}

/** Captura de centavos sin aritmética de punto flotante. */
export function rdvUrbNormalizeCents(value) {
  const digits = rdvUrbNormalizeDigits(value).replace(/^0+(?=\d)/, "");
  if (!digits) return "";
  const padded = digits.padStart(3, "0");
  return `${padded.slice(0, -2)}.${padded.slice(-2)}`;
}

export function rdvUrbNormalizePhone(value) {
  const text = rdvUrbNormalizeText(value).trim();
  return (text.startsWith("+") ? "+" : "") + rdvUrbNormalizeDigits(text);
}

export function rdvUrbNormalizeDecimal(value) {
  return rdvUrbNormalizeText(value).replace(/,/g, "");
}
