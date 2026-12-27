import { useEffect, useState } from "react";
import { Pencil, Lock } from "lucide-react";
import { rdvUrbGetCompanies } from "../../companies/index.js";
import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvUrbNotificationTable from "../components/RdvUrbNotificationTable.jsx";
import RdvUrbPriority from "../components/RdvUrbPriority.jsx";
import RdvUrbRuleEditor from "../components/RdvUrbRuleEditor.jsx";
import useRdvUrbNotifications, { rdvUrbRefreshNotifications } from "../hooks/useRdvUrbNotifications.js";
import { RDV_URB_FREQUENCIES } from "../utils/rdvUrbNotifications.js";

export default function RdvUrbNotificationSettingsPage() {
  const [companies, setCompanies] = useState([]);
  const [failed, setFailed] = useState(false);
  const [scope, setScope] = useState("");
  const [priority, setPriority] = useState("");
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  const request = useRdvUrbNotifications(scope, "rules");
  const company = companies.find(row => String(row.id) === scope);
  useEffect(() => {
    let active = true;
    rdvUrbGetCompanies().then(data => { if (active) setCompanies(data.companies); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  const columns = [
    { key: "name", header: "Regla", sortable: true, render: row => <span className="font-semibold text-sidebar">{row.name}</span> },
    { key: "module_label", header: "Módulo", sortable: true },
    { key: "priority", header: "Prioridad", sortable: true, render: row => <RdvUrbPriority priority={row.priority}/> },
    { key: "frequency", header: "Frecuencia", sortable: true, render: row => RDV_URB_FREQUENCIES[row.frequency] },
    { key: "is_active", header: "Estado", sortable: true, render: row => row.is_protected
      ? <RdvStatusBadge variant="info"><Lock size={14} className="mr-1"/>Protegida</RdvStatusBadge>
      : <RdvStatusBadge variant={row.is_active ? "success" : "neutral"}>{row.is_active ? "Activa" : "Inactiva"}</RdvStatusBadge> },
    ...(scope ? [{ key: "source", header: "Origen", render: row => Object.keys(row.overrides).length ? "Personalizada" : "Heredada" }] : []),
    { key: "actions", header: "Acciones", render: row => <div className="rdv-urb-alert-actions">
      <button className="bg-primary-soft text-primary" aria-label={`Editar ${row.name}`} title="Editar regla"
        onClick={() => { setEditing(row); setMessage(""); }}><Pencil size={16}/></button></div> },
  ];
  return <div className="rdv-urb-alerts space-y-3">
      {failed && <p role="alert" className="text-danger">No se pudo cargar el catálogo de empresas.</p>}
      {message && <p role="status" className="text-success">{message}</p>}
      <RdvUrbNotificationTable rules key={scope} request={request} rows={request.data} columns={columns} caption="Reglas de alertas"
        priority={priority} selectPriority={setPriority}>
        <label className="min-w-0">Ámbito
          <RdvSelect value={scope} onChange={event => { setScope(event.target.value); setPriority(""); setMessage(""); }}
            options={[{ value: "", label: "Configuración global" }, ...companies.map(row => ({ value: row.id, label: row.trade_name || row.name }))]}/>
        </label>
      </RdvUrbNotificationTable>
    {editing && <RdvUrbRuleEditor rule={editing} company={company} close={() => setEditing(null)}
      saved={text => { setMessage(text); setEditing(null); rdvUrbRefreshNotifications(); }}/>}
  </div>;
}
