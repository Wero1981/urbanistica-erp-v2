import * as normalizers from "./rdvUrbNormalizers.js";
import * as validators from "./rdvUrbValidators.js";
import * as masks from "./rdvUrbMasks.js";

const RDV_URB_INPUT_FORMATS = {
  text: { normalize: normalizers.rdvUrbNormalizeText },
  phone: { normalize: normalizers.rdvUrbNormalizePhone, format: value => value.startsWith("+") ? value : masks.rdvUrbMaskPhone(value), validate: value => validators.rdvUrbValidatePhone(value) || validators.rdvUrbValidateInternationalPhone(value), inputMode: "tel", message: "Ingrese 10 dígitos o un teléfono internacional con + y código de país." },
  rfc: { normalize: normalizers.rdvUrbNormalizeRfc, validate: validators.rdvUrbValidateRfc, maxLength: 13 },
  curp: { normalize: normalizers.rdvUrbNormalizeCurp, validate: validators.rdvUrbValidateCurp, maxLength: 18 },
  postalCode: { normalize: normalizers.rdvUrbNormalizeDigits, validate: validators.rdvUrbValidatePostalCode, maxLength: 5, inputMode: "numeric" },
  clabe: { normalize: normalizers.rdvUrbNormalizeDigits, format: masks.rdvUrbMaskClabe, validate: validators.rdvUrbValidateClabe, maxLength: 18, inputMode: "numeric" },
  bankAccount: { normalize: normalizers.rdvUrbNormalizeDigits, validate: validators.rdvUrbValidateBankAccount, maxLength: 30, inputMode: "numeric" },
  card: { normalize: normalizers.rdvUrbNormalizeDigits, validate: validators.rdvUrbValidateCardNumber, maxLength: 19, inputMode: "numeric", type: "password" },
  vin: { normalize: normalizers.rdvUrbNormalizeVin, validate: validators.rdvUrbValidateVin, maxLength: 17 },
  uppercase: { normalize: normalizers.rdvUrbNormalizeUppercase },
  currencyCode: { normalize: normalizers.rdvUrbNormalizeCurrencyCode, validate: validators.rdvUrbValidateCurrencyCode, maxLength: 3 },
  email: { normalize: normalizers.rdvUrbNormalizeEmail, validate: validators.rdvUrbValidateEmail, type: "email", maxLength: 254 },
  digits: { normalize: normalizers.rdvUrbNormalizeDigits, validate: validators.rdvUrbValidateInteger, inputMode: "numeric" },
  currency: { normalize: normalizers.rdvUrbNormalizeCents, format: masks.rdvUrbMaskCurrency, validate: value => validators.rdvUrbValidateAmount(value, { allowZero: true }), inputMode: "numeric", max: "99999999999999.99" },
  percentage: { normalize: normalizers.rdvUrbNormalizeCents, format: masks.rdvUrbMaskPercentage, validate: validators.rdvUrbValidateDecimal, inputMode: "numeric", min: "0", max: "100" },
  decimal: { normalize: normalizers.rdvUrbNormalizeDecimal, format: masks.rdvUrbMaskDecimal, validate: validators.rdvUrbValidateDecimal, inputMode: "decimal" },
  date: { normalize: normalizers.rdvUrbNormalizeDigits, format: masks.rdvUrbMaskDate, maxLength: 8, inputMode: "numeric" },
};

const RDV_URB_FIELD_FORMATS = {
  rfc: "rfc", curp: "curp", phone: "phone", mobile: "phone", postal_code: "postalCode",
  clabe: "clabe", account_number: "bankAccount", card_number: "card", currency: "currencyCode",
  vin: "vin", plates: "uppercase", email: "email", initial_value: "currency",
  contribution_amount: "currency", amount: "currency", total: "currency",
  percentage: "percentage", ownership_percentage: "percentage",
  land_area: "decimal", construction_area: "decimal", levels: "digits", year: "digits",
};

export function rdvUrbGetInputFormat(mask, name) {
  const selected = mask ?? RDV_URB_FIELD_FORMATS[name] ?? "text";
  const config = RDV_URB_INPUT_FORMATS[selected];
  if (!config) throw new Error(`Formato desconocido: ${selected}`);
  return { ...config, mask: selected };
}

/**
 * Determina la longitud máxima del valor normalizado.
 * No considera los separadores de las máscaras visuales.
 */
export function rdvUrbGetInputLimit(
  value,
  config,
  { maxLength, personType } = {}
) {
  let limit = config.maxLength;

  if (config.mask === "phone") {
    limit = value.startsWith("+") ? 16 : 10;
  }

  if (config.mask === "rfc") {
    limit = personType === "moral" ? 12 : 13;
  }

  if (maxLength != null) {
    limit = limit == null
      ? Number(maxLength)
      : Math.min(limit, Number(maxLength));
  }

  return limit;
}

export function rdvUrbInputMessage(value, config, { required, maxLength, min, max, personType } = {}) {
  if (!value || (config.mask === "text" && !value.trim()))
    return required ? "Este campo es obligatorio." : "";

  const limit = maxLength ?? (
    config.mask === "rfc" && personType === "moral"
      ? 12
      : config.maxLength
  );

  if (limit && value.length > limit)
    return `Máximo ${limit} caracteres.`;

  const valid = config.mask === "rfc" ? config.validate(value, personType) : config.validate?.(value);

  if (valid === false)
    return config.message ?? "El formato o dígito verificador no es válido.";

  if (["currency", "percentage", "decimal", "digits"].includes(config.mask)) {
    const lower = min ?? config.min;
    const upper = max ?? config.max;
    if (lower != null && lower !== "" && validators.rdvUrbCompareDecimal(value, lower) < 0)
      return `El mínimo es ${lower}.`;

    if (upper != null && upper !== "" && validators.rdvUrbCompareDecimal(value, upper) > 0)
      return `El máximo es ${upper}.`;
  }
  return "";
}

/**
 * Comprueba los límites permitidos durante la captura.
 *
 * Permite valores incompletos mientras el usuario escribe,
 * pero impide exceder la longitud y precisión autorizadas.
 */
export function rdvUrbCanCapture(
  value,
  config,
  options = {}
) {
  if (!value) return true;

  const limit = rdvUrbGetInputLimit(
    value,
    config,
    options
  );

  if (limit != null && value.length > limit) {
    return false;
  }

  const numericMasks = [
    "currency",
    "percentage",
    "decimal",
    "digits",
  ];

  if (numericMasks.includes(config.mask)) {
    const upper = options.max ?? config.max;

    // Impide capturar más de dos posiciones decimales.
    if (config.mask !== "digits") {
      if (!/^[0-9]+(?:\.[0-9]{0,2})?$/.test(value)) {
        return false;
      }
    }

    // Impide exceder el máximo numérico permitido.
    if (
      upper != null &&
      upper !== "" &&
      validators.rdvUrbCompareDecimal(
        value.endsWith(".") ? value + "0" : value,
        upper
      ) > 0
    ) {
      return false;
    }
  }

  return true;
}

/** Conserva la posición lógica al insertar o borrar junto a separadores. */
export function rdvUrbEditMaskedValue(text, cursor, config) {
  const value = config.normalize(text);
  const display = config.format ? config.format(value) : value;
  if (!config.format) return { value, display, cursor: config.normalize(text.slice(0, cursor)).length };
  const before = text.slice(0, cursor).replace(/[^0-9]/g, "").length;
  const total = text.replace(/[^0-9]/g, "").length;
  const formattedTotal = display.replace(/[^0-9]/g, "").length;
  const target = Math.max(0, before + formattedTotal - total);
  let count = 0;
  let position = 0;
  while (position < display.length && count < target) {
    if (/[0-9]/.test(display[position])) count++;
    position++;
  }
  return { value, display, cursor: position };
}

export function rdvUrbDeleteMaskedValue(text, start, end, backward) {
  if (start !== end) return { text: text.slice(0, start) + text.slice(end), cursor: start };
  let index = backward ? start - 1 : start;
  while (index >= 0 && index < text.length && !/[0-9]/.test(text[index])) index += backward ? -1 : 1;
  if (index < 0 || index >= text.length) return { text, cursor: start };
  return { text: text.slice(0, index) + text.slice(index + 1), cursor: index };
}
