import RdvUrbDrawer from "./RdvUrbDrawer.jsx";
import RdvUrbButton from "./RdvUrbButton.jsx";

export default function RdvUrbConfirmDialog({
  message, onCancel, onConfirm, confirmLabel = "Confirmar", confirmVariant = "danger",
  busy = false, blocked = false, children,
}) {
  return <RdvUrbDrawer centered label="Confirmar acción" onCancel={busy ? undefined : onCancel}>
    <p className="break-words">{message}</p>
    {children}
    <div className="mt-3 flex flex-wrap justify-end gap-2">
      <RdvUrbButton variant="secondary" disabled={busy} onClick={onCancel}>Cancelar</RdvUrbButton>
      <RdvUrbButton variant={confirmVariant} disabled={busy || blocked} onClick={onConfirm}>
        {busy ? "Procesando…" : confirmLabel}
      </RdvUrbButton>
    </div>
  </RdvUrbDrawer>;
}
