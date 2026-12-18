import RdvUrbExpandableDetails from "../../../shared/components/workspace/RdvUrbExpandableDetails.jsx";
import { Paperclip } from "lucide-react";
import RdvUrbAttachment from "../../../shared/components/workspace/RdvUrbAttachment.jsx";

const RDV_URB_PAYMENT_METHODS = {
  transfer:"Transferencia",cash:"Efectivo",card:"Tarjeta",check:"Cheque",other:"Otro",
};

export function RdvUrbMovementToggle({row,expanded,onToggle}) {

  const attachment = row.receipt?.name || row.receipt_name;
  return <RdvUrbExpandableDetails expanded={expanded} onToggle={onToggle}>
    {attachment && <Paperclip size={14} aria-label="Con adjunto" title={attachment}/>}
  </RdvUrbExpandableDetails>;
}

export default function RdvUrbMovementDetails({row,change,properties,onDownload,busy}) {
  const status = change ? "Borrador" : row.status==="posted" ? "Registrado" : "Cancelado";
  return <tr className="bg-slate-50">
    <td colSpan={6}>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] items-end gap-2 py-2
        [&_label]:grid [&_label]:gap-1 [&_input]:min-w-0 [&_select]:min-w-0">
        <label>Método de pago
          {change ? <select name="payment_method" required value={row.payment_method}
            onChange={e=>change("payment_method")(e.target.value)}>
            {Object.entries(RDV_URB_PAYMENT_METHODS).map(([key,name])=><option key={key} value={key}>{name}</option>)}
          </select> : <strong>{RDV_URB_PAYMENT_METHODS[row.payment_method]}</strong>}
        </label>
        <label>Referencia
          {change ? <input name="reference" maxLength={200} value={row.reference??""}
            onChange={e=>change("reference")(e.target.value)}/> : <strong>{row.reference||"—"}</strong>}
        </label>
        <label>Inmueble relacionado
          {change ? <select name="property" value={row.property??""} onChange={e=>change("property")(e.target.value)}>
            <option value="">Sin inmueble</option>
            {row.property && !properties.some(id=>String(id)===String(row.property)) &&
              <option disabled value={row.property}>#{row.property} · Sin vínculo</option>}
            {properties.map(property=><option key={property} value={property}>#{property}</option>)}
          </select> : <strong>{row.property?"#"+row.property:"Sin inmueble"}</strong>}
        </label>
        <label className="flex! items-center gap-1 py-1">
          {change ? <input type="checkbox" name="recurring" checked={!!row.recurring}
            onChange={e=>change("recurring")(e.target.checked)}/> : null}
          Movimiento recurrente { !change && <strong>{row.recurring?"Sí":"No"}</strong>}
        </label>
        <div data-receipt>
          {change ? <RdvUrbAttachment compact label="Comprobante" file={row.receipt} onChange={change("receipt")}/> :
            row.receipt_name ? <button type="button" className="underline" disabled={busy} onClick={onDownload}>
              Descargar {row.receipt_name}
            </button> : "Sin comprobante"}
        </div>
        <div>Estado <strong>{status}</strong></div>
      </div>
    </td>
  </tr>;
}
