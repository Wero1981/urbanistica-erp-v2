import { useState } from "react";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvUrbBusinessField from "./RdvUrbBusinessField.jsx";
import RdvUrbBusinessCapture from "./RdvUrbBusinessCapture.jsx";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import { rdvUrbBusinessService } from "../services/rdvUrbBusinessService.js";

export default function RdvUrbBusinessDistributionForm({ companyId, businessId, period, onSaved, onCancel }) {
  const [values, setValues] = useState({ period_start: period?.from ?? "", period_end: period?.to ?? "", total: "", request_id: crypto.randomUUID() });
  const [preview, setPreview] = useState(null);
  const mutation = useRdvUrbBusinessMutation();
  function change(next) { setValues(next); setPreview(null); }
  function submit() {
    if (!preview) return mutation.run(() => rdvUrbBusinessService.preview(companyId, businessId, values), setPreview);
    return mutation.run(() => rdvUrbBusinessService.distribute(companyId, businessId, { ...values, preview_token: preview.preview_token }), onSaved);
  }
  return <RdvUrbBusinessCapture title="Registrar reparto" busy={mutation.busy} error={mutation.error} disabled={Boolean(preview && !preview.valid)} onCancel={onCancel} onSubmit={submit} submitLabel={preview ? "Confirmar reparto íntegro" : "Vista previa"}>
    <div className="grid gap-4 md:grid-cols-3">
      <RdvUrbBusinessField name="period_start" label="Inicio del periodo" values={values} onChange={change} type="date" required disabled={mutation.busy} />
      <RdvUrbBusinessField name="period_end" label="Cierre del periodo" values={values} onChange={change} type="date" min={values.period_start} required disabled={mutation.busy} />
      <RdvUrbBusinessField name="total" label="Utilidad total a repartir" values={values} onChange={change} type="number" min="0.01" max="99999999999999.99" step="0.01" required disabled={mutation.busy} />
    </div>
    {preview && <><p>Utilidad disponible en el periodo: ${preview.available}</p><p className={preview.valid ? "text-green-700" : "text-red-700"} role="status">Participación vigente al cierre: {preview.percentage_total} %. {preview.valid ? "Puede confirmar el reparto." : "Debe sumar 100 % para confirmar."}</p><RdvDataTable data={preview.rows.map((row) => ({ ...row, id: row.partner }))} columns={[{ key: "partner_name", header: "Socio" }, { key: "percentage", header: "% aplicado" }, { key: "amount", header: "Importe" }]} emptyTitle="No hay participaciones vigentes" /><button type="button" disabled={mutation.busy} onClick={() => setPreview(null)} className="underline">Actualizar vista previa</button></>}
    <p className="text-sm text-slate-500">Se guardan los porcentajes e importes aplicados. Los centavos se asignan por restos mayores para conservar el total.</p>
  </RdvUrbBusinessCapture>;
}
