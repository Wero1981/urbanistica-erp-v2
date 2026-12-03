import { useState } from "react";
import { RdvUrbCompanyPartnersForm } from "../../companies/index.js";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import RdvUrbBusinessField from "./RdvUrbBusinessField.jsx";
import RdvUrbBusinessAttachment from "./RdvUrbBusinessAttachment.jsx";
import RdvUrbBusinessCapture from "./RdvUrbBusinessCapture.jsx";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import { rdvUrbBusinessService } from "../services/rdvUrbBusinessService.js";

export default function RdvUrbBusinessParticipationForm({ companyId, businessId, record, onSaved, onCancel }) {
  const [partner, setPartner] = useState(null);
  const [selecting, setSelecting] = useState(false);
  const [values, setValues] = useState({ percentage: "", start_date: "", end_date: record?.end_date ?? "", agreement: null });
  const mutation = useRdvUrbBusinessMutation();
  if (selecting) return <section className="rounded-2xl border border-border bg-white p-5"><h2 className="mb-4 text-xl font-semibold">Buscar o agregar socio</h2><RdvUrbCompanyPartnersForm companyId={companyId} onSelected={(item) => { setPartner(item); setSelecting(false); }} onCancel={() => setSelecting(false)} /></section>;
  return <RdvUrbBusinessCapture title={record ? `Cerrar vigencia · ${record.partner_name}` : "Registrar participación"} busy={mutation.busy} error={mutation.error} disabled={!record && !partner} onCancel={onCancel} onSubmit={() => mutation.run(() => record ? rdvUrbBusinessService.close(companyId, businessId, record.id, values.end_date) : rdvUrbBusinessService.participate(companyId, businessId, { ...values, partner: partner.id }), onSaved)}>
    {!record && <>
      <div className="flex flex-wrap items-center gap-3"><RdvButton variant="secondary" onClick={() => setSelecting(true)} disabled={mutation.busy}>Buscar o dar de alta socio</RdvButton>{partner && <p>{partner.person.business_name || `${partner.person.first_name} ${partner.person.last_name}`}</p>}</div>
      <div className="grid gap-4 md:grid-cols-2"><RdvUrbBusinessField name="percentage" label="Participación en el negocio (%)" values={values} onChange={setValues} type="number" min="0.01" max="100" step="0.01" required disabled={mutation.busy} /><RdvUrbBusinessField name="start_date" label="Vigente desde" values={values} onChange={setValues} type="date" required disabled={mutation.busy} /></div>
    </>}
    <RdvUrbBusinessField name="end_date" label="Vigente hasta (inclusive)" values={values} onChange={setValues} type="date" min={record?.start_date || values.start_date} required={Boolean(record)} disabled={mutation.busy} />
    {!record && <RdvUrbBusinessAttachment label="Adjuntar acuerdo de participación" file={values.agreement} onChange={(agreement) => setValues({ ...values, agreement })} disabled={mutation.busy} />}
    <p className="text-sm text-slate-500">Para cambiar el porcentaje, cierre la vigencia anterior y registre una nueva. Los periodos del mismo socio no pueden superponerse.</p>
  </RdvUrbBusinessCapture>;
}
