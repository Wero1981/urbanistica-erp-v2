import RdvUrbDrawer from "./RdvUrbDrawer.jsx";
import RdvUrbButton from "./RdvUrbButton.jsx";

export default function RdvUrbConfirmDialog({message, onCancel, onConfirm, confirmLabel = "Confirmar"}) {
  return <RdvUrbDrawer centered label="Confirmar acción" onCancel={onCancel}>
    <p>{message}</p>
    <div className="mt-3 flex justify-end gap-2">
      <RdvUrbButton variant="secondary" onClick={onCancel}>Cancelar</RdvUrbButton>
      <RdvUrbButton variant="danger" onClick={onConfirm}>{confirmLabel}</RdvUrbButton>
    </div>
  </RdvUrbDrawer>;
}
