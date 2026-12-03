import { useCallback, useState } from "react";
import { rdvUrbPropertyService } from "../../properties/index.js";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvFormField from "../../../shared/components/ui/RdvFormField.jsx";
import RdvUrbBusinessField from "./RdvUrbBusinessField.jsx";
import RdvUrbBusinessCapture from "./RdvUrbBusinessCapture.jsx";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import { rdvUrbBusinessService } from "../services/rdvUrbBusinessService.js";
import { RDV_URB_BUSINESS_ACTIVITIES } from "../constants/RDV_URB_BUSINESS_ACTIVITIES.js";

export default function RdvUrbBusinessForm({ company, record, onSaved, onCancel }) {
  const [values, setValues] = useState({ name: record?.name ?? "", activity: record?.activity ?? "hotel", properties: record?.properties ?? [] });
  const loader = useCallback(() => rdvUrbPropertyService.list(company.id), [company.id]);
  const properties = useRdvUrbBusinessQuery(loader);
  const mutation = useRdvUrbBusinessMutation();
  return <RdvUrbBusinessCapture title={record ? "Editar negocio" : "Nuevo negocio"} busy={mutation.busy} error={mutation.error || properties.error} onCancel={onCancel} onSubmit={() => mutation.run(() => rdvUrbBusinessService.save(company.id, record?.id, values), onSaved)}>
    <div className="grid gap-4 md:grid-cols-2">
      <RdvUrbBusinessField name="name" label="Nombre" values={values} onChange={setValues} required maxLength={200} disabled={mutation.busy} />
      <RdvFormField id="business-activity" label="Giro" required><RdvSelect id="business-activity" value={values.activity} options={RDV_URB_BUSINESS_ACTIVITIES} onChange={(e) => setValues({ ...values, activity: e.target.value })} disabled={mutation.busy} required /></RdvFormField>
      <p className="text-sm">Empresa: <strong>{company.name}</strong></p>
    </div>
    <fieldset disabled={mutation.busy} className="space-y-2"><legend className="font-medium">Inmuebles vinculados (opcional)</legend>
      {properties.loading && <p role="status">Cargando inmuebles…</p>}
      {properties.error && <button type="button" onClick={properties.reload} className="underline">Reintentar inmuebles</button>}
      {properties.data?.map((property) => <label key={property.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={values.properties.includes(property.id)} onChange={(e) => setValues({ ...values, properties: e.target.checked ? [...values.properties, property.id] : values.properties.filter((id) => id !== property.id) })} />{property.asset.name}</label>)}
      {properties.data?.length === 0 && <p className="text-sm text-slate-500">No hay inmuebles. Puede crear el negocio sin vincularlos.</p>}
    </fieldset>
  </RdvUrbBusinessCapture>;
}
