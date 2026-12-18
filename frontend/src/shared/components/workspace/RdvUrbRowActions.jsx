import { Check, X, Pencil, Trash2 } from "lucide-react";
import RdvUrbIconButton from "./RdvUrbIconButton.jsx";

export default function RdvUrbRowActions({onCancel, onEdit, onDelete, disabled, saveDisabled, children}) {
  return <span className="inline-flex items-center">
    {onCancel && <>
      <RdvUrbIconButton icon={Check} type="submit" disabled={disabled || saveDisabled} label="Guardar fila · Ctrl+Enter"/>
      <RdvUrbIconButton icon={X} disabled={disabled} label="Cancelar · Esc" onClick={onCancel}/>
    </>}
    {onEdit && <RdvUrbIconButton icon={Pencil} disabled={disabled} label="Editar" onClick={onEdit}/>}
    {onDelete && <RdvUrbIconButton icon={Trash2} disabled={disabled} label="Eliminar" onClick={onDelete}/>}
    {children}
  </span>;
}
