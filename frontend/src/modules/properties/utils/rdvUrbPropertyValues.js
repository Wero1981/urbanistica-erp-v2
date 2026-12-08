/** Mapeo del contrato inmobiliario; documentos y pagos conservan sus relaciones. */
const RDV_URB_PROPERTY_TEXT_FIELDS = [
  "postal_code",
  "state",
  "municipality",
  "neighborhood",
  "street",
  "exterior_number",
  "interior_number",
  "cadastral_key",
  "seller",
  "deed_number",
  "public_registry",
  "notary_number",
  "notary_name",
];


  
export function rdvUrbGetPropertyValues(record) {
  return {
    asset: { name: record?.asset?.name ?? "", description: record?.asset?.description ?? "" },
    property_type: String(record?.property_type ?? ""),
    ...Object.fromEntries([...RDV_URB_PROPERTY_TEXT_FIELDS, "land_area", "construction_area", "levels", "acquisition_date", "initial_value"].map((key) => [key, record?.[key] ?? ""])),
    physical_details: record?.physical_details ?? "",
    cadastral_file: record?.documents?.find((document) => document.slot === "cadastral_file") ?? null,
    deed_file: record?.documents?.find((document) => document.slot === "deed_file") ?? null,
    payments: (record?.payments ?? []).map((payment) => ({ ...payment, receipt: record?.documents?.find((document) => document.slot === `receipt-${payment.id}`) ?? null })),
  };
}
export function rdvUrbPropertyPayload(values, { editing = false } = {}) {
  return {
    asset: { name: values.asset.name.trim(), description: values.asset.description.trim() },
    ...(!editing ? { property_type: Number(values.property_type) } : {}),
    ...Object.fromEntries(RDV_URB_PROPERTY_TEXT_FIELDS.map((key) => [key, values[key].trim()])),
    land_area: values.land_area === "" ? null : values.land_area,
    construction_area: values.construction_area === "" ? null : values.construction_area,
    levels: values.levels === "" ? null : Number(values.levels),
    physical_details: values.physical_details,
    acquisition_date: values.acquisition_date || null,
    initial_value: values.initial_value === "" ? null : values.initial_value,
    payments: values.payments.map(({ id, method, bank, date, amount }) => ({ id, method, bank: method === "cash" ? "" : bank.trim(), date, amount })),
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


/** Un único envío permite confirmar el guardado conjunto de campos y archivos. */
export function rdvUrbPropertyRequest(values, options) {
  const payload = rdvUrbPropertyPayload(values, options);
  const attachments = [
    ["cadastral_file", values.cadastral_file], ["deed_file", values.deed_file],
    ...values.payments.map((payment) => [`receipt-${payment.id}`, payment.receipt]),
  ];
  const form = new FormData();
  let uploads = 0;
  payload.document_changes = [];
  for (const [slot, value] of attachments) {
    if (value instanceof File) {
      const key = `file_${uploads++}`;
      form.append(key, value);
      payload.document_changes.push({ slot, file: key });
    } else if (value == null) {
      payload.document_changes.push({ slot, file: null });
    }
  }
  if (!uploads) return payload;
  form.append("payload", JSON.stringify(payload));
  return form;
}
