/** Estado y preparación del guardado inmobiliario; Vehículos conserva su borrador. */
import { useState } from "react";
import { rdvUrbGetPropertyValues, rdvUrbPropertyRequest } from "../utils/rdvUrbPropertyValues.js";

export default function useRdvUrbPropertyForm(record, onSave, category = "property") {
  const [values, setValues] = useState(() => rdvUrbGetPropertyValues(record));
  const [draft, setDraft] = useState(() => ({ payments: [], ...record }));
  const [dirty, setDirty] = useState(false);
  function change(field, value) {
    setDirty(true);
    setValues((current) => ({ ...current, [field]: value }));
  }
  function changeAsset(field, value) {
    setDirty(true);
    setValues((current) => ({ ...current, asset: { ...current.asset, [field]: value } }));
  }
  function changeDraft(field, value) {
    setDirty(true);
    setDraft((current) => ({ ...current, [field]: value }));
  }
  async function save() {
    const payload = category === "vehicle"
      ? { asset: { name: `${draft.brand ?? ""} ${draft.model ?? ""}`.trim() }, ...draft, year: draft.year ? Number(draft.year) : null }
      : rdvUrbPropertyRequest(values, { editing: Boolean(record?.id) });
    if (await onSave(payload)) setDirty(false);
  }
  return { values, change, changeAsset, draft, changeDraft, dirty, save };
}
