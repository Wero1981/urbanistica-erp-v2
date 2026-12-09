import { useState } from "react";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import RdvUrbBusinessField from "./RdvUrbBusinessField.jsx";
import RdvUrbBusinessAttachment from "./RdvUrbBusinessAttachment.jsx";
import RdvUrbBusinessCapture from "./RdvUrbBusinessCapture.jsx";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import { rdvUrbBusinessService } from "../services/rdvUrbBusinessService.js";

export default function RdvUrbBusinessPaymentForm({ companyId, businessId, allocation, periodEnd, onSaved, onCancel }) {
  const [values, setValues] = useState({ date: "", amount: "", reference: "", receipt: null, request_id: crypto.randomUUID() });
  const mutation = useRdvUrbBusinessMutation();
  return <RdvUrbBusinessCapture title={`Registrar pago · ${allocation.partner_name}`} busy={mutation.busy} error={mutation.error} onCancel={onCancel} onSubmit={() => mutation.run(() => rdvUrbBusinessService.pay(companyId, businessId, allocation.id, values), onSaved)}>
    <p>Le corresponde: ${allocation.amount} · Pagado: ${allocation.paid} · Saldo: <strong>${allocation.balance}</strong></p>
    <div className="grid gap-4 md:grid-cols-3">
      <RdvUrbBusinessField name="date" label="Fecha de pago" values={values} onChange={setValues} type="date" min={periodEnd} required disabled={mutation.busy} />
      <RdvUrbBusinessField name="amount" label="Importe del pago" values={values} onChange={setValues} type="number" min="0.01" max={allocation.balance} step="0.01" required disabled={mutation.busy} />
      <RdvUrbBusinessField name="reference" label="Referencia" values={values} onChange={setValues} maxLength={200} disabled={mutation.busy} />
    </div>
    <RdvButton type="button" variant="secondary" disabled={mutation.busy} onClick={() => setValues({ ...values, amount: allocation.balance })}>
      Usar saldo completo
    </RdvButton>
    <RdvUrbBusinessAttachment label="Adjuntar comprobante de pago" file={values.receipt} onChange={(receipt) => setValues({ ...values, receipt })} disabled={mutation.busy} />
  </RdvUrbBusinessCapture>;
}
