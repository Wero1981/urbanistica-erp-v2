import { useEffect, useState } from "react";
import { BellPlus } from "lucide-react";
import { RDV_URB_ROLES } from "../../../core/permissions/RDV_URB_ROLES.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { rdvUrbPropertyService } from "../../properties/index.js";
import RdvUrbDrawer from "../../../shared/components/workspace/RdvUrbDrawer.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvTextarea from "../../../shared/components/ui/RdvTextarea.jsx";
import { rdvUrbNotificationService as api } from "../services/rdvUrbNotificationService.js";
import { RDV_URB_PRIORITIES, rdvUrbOptions } from "../utils/rdvUrbNotifications.js";

export default function RdvUrbManualAlert({ companies, initial, close, saved }) {
  const [company, setCompany] = useState(initial);
  const [draft, setDraft] = useState({ title: "", message: "", module: "companies", object_id: "",
    due_date: "", priority: "warning", repeat: "once", advance_days: 0, recipient_roles: ["administrador"] });
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const related = draft.module !== "companies";

  useEffect(() => {
    if (!company || !related) return;
    let active = true;
    const list = draft.module === "vehicles" ? rdvUrbPropertyService.listVehicles : rdvUrbPropertyService.list;
    list(company).then(rows => {
      if (active) setRecords(rows.filter(row => row.asset.status === "active").map(row => ({
        value: row.id, label: row.asset.code + " · " + row.asset.name,
      })));
    }).catch(err => { if (active) setError(rdvUrbApiError(err)); });
    return () => { active = false; };
  }, [company, draft.module, related]);

  function change({ target: { name, value } }) {
    const reset = name === "company" || name === "module";
    if (reset) {
      setRecords([]);
      setError("");
    }
    if (name === "company") setCompany(value);
    setDraft({ ...draft, ...(name === "company" ? {} : { [name]: value }), ...(reset ? { object_id: "" } : {}) });
  }
  function field(name) {
    return { id: "manual-" + name, name, value: draft[name], onChange: change };
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.create(company, { ...draft, object_id: related ? Number(draft.object_id) : null });
      saved(company, data.available_on);
    } catch (err) {
      setError(rdvUrbApiError(err));
      setBusy(false);
    }
  }
  return <RdvUrbDrawer label="Nueva alerta" onCancel={() => !busy && close()}>
    <form onSubmit={submit} className="space-y-4">
      <RdvSectionHeading icon={BellPlus}>Nueva alerta manual</RdvSectionHeading>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><RdvInput {...field("title")} label="Título" maxLength={150} required/></div>
        <label>Empresa<RdvSelect name="company" value={company} onChange={change} required
          options={[{ value: "", label: "Seleccione una empresa" }, ...companies.map(c => ({ value: c.id, label: c.trade_name || c.name }))]}/></label>
        <label>Módulo<RdvSelect {...field("module")} options={rdvUrbOptions({ companies: "Empresa", properties: "Inmuebles", vehicles: "Vehículos" })}/></label>
        {related && <label className="sm:col-span-2">Registro relacionado<RdvSelect {...field("object_id")} required
          options={[{ value: "", label: "Seleccione un registro" }, ...records]}/></label>}
        <RdvInput {...field("due_date")} label="Vencimiento" type="date" required/>
        <RdvInput {...field("advance_days")} label="Días de anticipación" type="number" min="0" max="3650" required/>
        <label>Prioridad<RdvSelect {...field("priority")} options={rdvUrbOptions(RDV_URB_PRIORITIES)}/></label>
        <label>Repetir al resolver<RdvSelect {...field("repeat")} options={rdvUrbOptions({ once: "No repetir", monthly: "Mensualmente", yearly: "Anualmente" })}/></label>
        <label className="sm:col-span-2">Descripción<RdvTextarea {...field("message")}/></label>
        <div className="sm:col-span-2">Destinatarios con acceso al módulo</div>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          {Object.entries(RDV_URB_ROLES).map(([code, label]) => <label key={code}>
            <input type="checkbox" checked={draft.recipient_roles.includes(code)} disabled={code === "administrador"}
              onChange={e => setDraft({ ...draft, recipient_roles: e.target.checked ? [...draft.recipient_roles, code]
                : draft.recipient_roles.filter(role => role !== code) })}/> {label}
          </label>)}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <RdvUrbButton disabled={busy} variant="secondary" onClick={close}>Cancelar</RdvUrbButton>
        <RdvUrbButton disabled={busy} type="submit">Guardar alerta</RdvUrbButton>
      </div>
    </form>
  </RdvUrbDrawer>;
}
