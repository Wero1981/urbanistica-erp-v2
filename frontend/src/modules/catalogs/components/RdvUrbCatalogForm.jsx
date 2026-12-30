import { useState } from "react";
import { Save, SquarePen } from "lucide-react";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbDrawer from "../../../shared/components/workspace/RdvUrbDrawer.jsx";
import { rdvUrbCatalogPayload, rdvUrbCatalogErrors } from "../utils/rdvUrbCatalog.js";

export default function RdvUrbCatalogForm({ catalog, rows, record, busy, failure, onSave, onCancel }) {
  const [errors, setErrors] = useState({});
  const title = record.id ? "Editar registro" : "Nuevo registro";
  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const payload = rdvUrbCatalogPayload(catalog, values, Boolean(record.id));
    const issues = rdvUrbCatalogErrors(catalog, payload, rows, record.id);
    setErrors(issues);
    const first = Object.keys(issues)[0];
    if (first) event.currentTarget.elements.namedItem(first)?.focus();
    else onSave(payload);
  }
  function field(key, label, maxLength) {
    return <RdvInput id={`catalog-${key}`} name={key} label={label} maxLength={maxLength}
      required defaultValue={record[key] ?? ""} readOnly={Boolean(record.id && key !== "name")}
      className="min-h-9! rounded-md! border-slate-400 read-only:bg-surface-muted"
      error={errors[key]} />;
  }
  return <RdvUrbDrawer centered label={title} onCancel={busy ? undefined : onCancel}>
    <form onSubmit={submit} className="space-y-3">
      <RdvSectionHeading icon={SquarePen}>{title}</RdvSectionHeading>
      <p className="text-sm text-text-muted">{catalog.title}</p>
      {field("name", "Nombre", catalog.kind ? 120 : 100)}
      {!catalog.kind && <>
        <div className="flex gap-3">
          {field("code", "Clave", 50)}
          {catalog.prefix && field("prefix", "Prefijo", 10)}
        </div>
        <p className="text-xs text-text-muted">Las claves se conservan después de guardar.</p>
      </>}
      {failure && <p role="alert" className="text-sm text-danger">{failure}</p>}
      <div className="flex justify-end gap-2">
        <RdvUrbButton disabled={busy} variant="secondary" onClick={onCancel}>Cancelar</RdvUrbButton>
        <RdvUrbButton disabled={busy} type="submit"><Save size={16}/>{busy ? "Guardando…" : "Guardar"}</RdvUrbButton>
      </div>
    </form>
  </RdvUrbDrawer>;
}
