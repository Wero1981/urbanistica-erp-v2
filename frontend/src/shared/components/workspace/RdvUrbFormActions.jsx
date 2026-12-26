import RdvUrbButton from "./RdvUrbButton.jsx";

export default function RdvUrbFormActions({ onCancel, saving, blocked, readOnly, formId }) {
  return <div className="rdv-urb-form-actions flex shrink-0 justify-end gap-2 border-t border-border p-1">
    <RdvUrbButton variant="secondary" disabled={saving} onClick={onCancel} aria-keyshortcuts="Escape">
      {readOnly ? "Volver al listado" : "Cancelar"} · Esc
    </RdvUrbButton>
    {!readOnly && <RdvUrbButton type="submit" form={formId} disabled={blocked || saving} aria-keyshortcuts="Control+Enter">
      {saving ? "Guardando…" : "Guardar · Ctrl+Enter"}
    </RdvUrbButton>}
  </div>;
}
