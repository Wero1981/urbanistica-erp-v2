/** Pagos del inmueble; Vehículos conserva su captura temporal. */
import RdvUrbPropertyField from "./RdvUrbPropertyField.jsx";
import RdvUrbPropertyAttachment from "./RdvUrbPropertyAttachment.jsx";
import { rdvUrbPaymentTotal } from "../utils/rdvUrbPropertyValues.js";

export default function RdvUrbPropertyPayments({ payments, onChange, readOnly, disabled, persistent = false, onDownload, downloading }) {
  function update(id, field, value) {
    onChange(payments.map((payment) => payment.id === id
      ? { ...payment, [field]: value, ...(field === "method" && value === "cash" ? { bank: "" } : {}) } : payment));
  }
  return <div className="space-y-4">
    {!persistent && !readOnly && <p className="text-sm text-amber-700">Los pagos se pueden preparar y sumar, pero todavía no se pueden guardar. La captura es temporal.</p>}
    {payments.length === 0 && <p className="text-sm text-slate-500">{readOnly ? "No hay información de pagos disponible." : "Agregue los pagos de la adquisición."}</p>}
    {payments.map((payment, index) => <fieldset key={payment.id} disabled={disabled} className="space-y-3 rounded-xl border p-4">
      <legend className="px-1 font-medium">Pago {index + 1}</legend>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <RdvUrbPropertyField name={`method-${payment.id}`} label="Método" value={payment.method} onChange={(value) => update(payment.id, "method", value)} readOnly={readOnly} required options={[
          { value: "", label: "Seleccione un método" }, { value: "cash", label: "Efectivo" }, { value: "transfer", label: "Transferencia" }, { value: "check", label: "Cheque" }, { value: "card", label: "Tarjeta" },
        ]} />
        {payment.method && payment.method !== "cash" && <RdvUrbPropertyField name={`bank-${payment.id}`} label="Banco" value={payment.bank} onChange={(value) => update(payment.id, "bank", value)} readOnly={readOnly} maxLength={persistent ? 200 : undefined} required />}
        <RdvUrbPropertyField name={`date-${payment.id}`} label="Fecha" type="date" value={payment.date} onChange={(value) => update(payment.id, "date", value)} readOnly={readOnly} required />
        <RdvUrbPropertyField name={`amount-${payment.id}`} label="Importe" type="number" min="0.01" step="0.01" value={payment.amount} onChange={(value) => update(payment.id, "amount", value)} readOnly={readOnly} required />
        <RdvUrbPropertyAttachment name={`receipt-${payment.id}`} label="Comprobante de pago" value={payment.receipt} onChange={(value) => update(payment.id, "receipt", value)} readOnly={readOnly} disabled={disabled} persistent={persistent} onDownload={onDownload} downloading={downloading} />
      </div>
      {!readOnly && <button type="button" onClick={() => onChange(payments.filter((item) => item.id !== payment.id))} className="text-sm text-red-700">Quitar pago</button>}
    </fieldset>)}
    <div className="flex flex-wrap items-center justify-between gap-4">
      {!readOnly && <button type="button" disabled={disabled} onClick={() => onChange([...payments, { id: crypto.randomUUID(), method: "", bank: "", date: "", amount: "", receipt: null }])} className="rounded-xl border px-4 py-2 text-sm">Agregar pago</button>}
      <p className="font-semibold" aria-live="polite">{readOnly && !payments.length ? "Total: sin información" : `Total capturado: ${rdvUrbPaymentTotal(payments)}`}</p>
    </div>
  </div>;
}
