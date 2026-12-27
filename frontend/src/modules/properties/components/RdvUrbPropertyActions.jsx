import { EllipsisVertical, Eye, Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";

export default function RdvUrbPropertyActions({ row, base, canWrite, canRemove, busy, remove, more }) {
  const path = `${base}/${row.id}`;
  return <div className="rdv-urb-property-actions flex items-center gap-1" role="group" aria-label={row.asset.code}>
    <Link to={path} title="Ver información" aria-label="Ver información" className="bg-primary-soft text-primary"><Eye size={17}/></Link>
    {canWrite && <Link to={path + "/editar"} title="Editar" aria-label="Editar" className="bg-info-soft text-info"><Pencil size={16}/></Link>}
    {canRemove && <button type="button" title="Dar de baja" aria-label="Dar de baja" className="bg-danger-soft text-danger"
      disabled={busy} onClick={() => remove(row)}><Trash2 size={16}/></button>}
    <button type="button" title="Más opciones" aria-label="Más opciones" aria-haspopup="dialog"
      onClick={() => more(row)}><EllipsisVertical size={17}/></button>
  </div>;
}
