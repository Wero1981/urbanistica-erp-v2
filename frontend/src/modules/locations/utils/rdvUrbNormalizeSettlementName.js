/** Normaliza nombres de asentamientos para conservar la selección existente. */

export const rdvUrbNormalizeSettlementName = (value) => String(value ?? "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
