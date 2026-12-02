/** Mapeo explícito del contrato actual. Los borradores comerciales nunca viajan en physical_details. */
export function rdvUrbGetPropertyValues(record) {
  return {
    asset: { name: record?.asset?.name ?? "", description: record?.asset?.description ?? "" },
    property_type: String(record?.property_type ?? ""),
    ...Object.fromEntries(["postal_code", "state", "municipality", "neighborhood", "street", "exterior_number", "interior_number", "land_area", "construction_area", "levels"].map((key) => [key, record?.[key] ?? ""])),
    physical_details: { ...(record?.physical_details ?? {}) },
  };
}
export function rdvUrbPropertyPayload(values) {
  return {
    asset: { name: values.asset.name.trim(), description: values.asset.description.trim() },
    property_type: Number(values.property_type),
    ...Object.fromEntries(["postal_code", "state", "municipality", "neighborhood", "street", "exterior_number", "interior_number"].map((key) => [key, values[key].trim()])),
    land_area: values.land_area === "" ? null : values.land_area,
    construction_area: values.construction_area === "" ? null : values.construction_area,
    levels: values.levels === "" ? null : Number(values.levels),
    physical_details: Object.fromEntries(Object.entries(values.physical_details).filter(([, value]) => value !== "")),
  };
}
/** Suma exacta en centavos, sin errores de coma flotante. */
export function rdvUrbPaymentTotal(payments) {
  const cents = payments.reduce((total, payment) => {
    const amount = String(payment.amount ?? "");
    if (!/^\d+(\.\d{1,2})?$/.test(amount)) return total;
    const [whole, fraction = ""] = amount.split(".");
    return total + BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  }, 0n);
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}
export function rdvUrbHasPropertyDraft(draft) {
  return Object.values(draft).some((value) => Array.isArray(value) ? value.length > 0 : Boolean(value));
}
