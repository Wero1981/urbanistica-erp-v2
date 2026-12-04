/** Estado y preparación del guardado inmobiliario; Vehículos conserva su borrador. */
import { useState } from "react";
import { rdvUrbGetPropertyValues, rdvUrbPropertyRequest } from "../utils/rdvUrbPropertyValues.js";

export default function useRdvUrbPropertyForm(record, onSave) {
  const [values, setValues] = useState(() => rdvUrbGetPropertyValues(record));
  const [draft, setDraft] = useState({ payments: [] });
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
    if (await onSave(rdvUrbPropertyRequest(values, { editing: Boolean(record?.id) }))) setDirty(false);
  }
  return { values, change, changeAsset, draft, changeDraft, dirty, save };
}
