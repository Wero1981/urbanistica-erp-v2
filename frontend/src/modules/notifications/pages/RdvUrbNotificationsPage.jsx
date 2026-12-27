import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Plus, CircleCheck, ArrowLeft, BellRing, CircleAlert, TriangleAlert, Info, Settings, CheckCheck, Check, Clock, Eye, RefreshCw } from "lucide-react";
import { useRdvUrbCompany } from "../../companies/index.js";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbPageHeader from "../../../shared/components/workspace/RdvUrbPageHeader.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbDrawer from "../../../shared/components/workspace/RdvUrbDrawer.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";
import RdvUrbNotificationTable from "../components/RdvUrbNotificationTable.jsx";
import RdvUrbManualAlert from "../components/RdvUrbManualAlert.jsx";
import RdvUrbPriority from "../components/RdvUrbPriority.jsx";
import useRdvUrbNotifications, { rdvUrbRefreshNotifications } from "../hooks/useRdvUrbNotifications.js";
import { rdvUrbNotificationService as api } from "../services/rdvUrbNotificationService.js";
import { RDV_URB_MODULES, rdvUrbAlertDate, rdvUrbAlertTarget } from "../utils/rdvUrbNotifications.js";

const metrics = [
  ["", "Activas", BellRing, "text-primary"],
  ["critical", "Críticas", CircleAlert, "text-danger"],
  ["warning", "Advertencias", TriangleAlert, "text-warning"],
  ["info", "Informativas", Info, "text-info"],
];
const views = { active: "Activas", snoozed: "Pospuestas", history: "Historial" };

export default function RdvUrbNotificationsPage({ back, adminState }) {
  const { activeCompany, selectCompany } = useRdvUrbCompany();
  const { role } = useRdvUrbAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const scope = params.get("empresa") || "";
  const [view, setView] = useState("active");
  const [priority, setPriority] = useState("");
  const [creating, setCreating] = useState(false);
  const [closing, setClosing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRdvUrbNotifications(null, "active");
  const other = useRdvUrbNotifications(null, view === "active" ? "idle" : view);
  const request = view === "active" ? active : other;
  const scheduled = view === "scheduled";
  const history = view === "history";
  const admin = role === "administrador";

  const companies = active.data?.companies ?? other.data?.companies ?? [];
  const inScope = row => !scope || (scope === "global" ? row.company_id == null : String(row.company_id) === scope);
  const alerts = active.data?.rows.filter(inScope);
  const rows = request.data?.rows.filter(inScope);

  async function open(row) {
    setBusy(true);
    try {
      if (row.company_id != null && activeCompany?.id !== row.company_id) await selectCompany(row.company_id);
      navigate(rdvUrbAlertTarget(row), { state: row.module === "security" ? adminState : undefined });
    } catch (err) {
      setError(rdvUrbApiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      await action();
      setSelected(null);
      setClosing(null);
    } catch (err) {
      setError(rdvUrbApiError(err));
    } finally {
      rdvUrbRefreshNotifications();
      setBusy(false);
    }
  }

  function status(row) {
    if (scheduled) return "Programada";
    if (history) return "Resuelta";
    if (view === "snoozed") return "Pospuesta";
    return row.unread ? "Sin leer" : "Leída";
  }
  const dateKey = history ? "resolved_at" : view === "snoozed" ? "snoozed_until" : "due_date";
  const columns = [
    { key: "priority", header: "Prioridad", sortable: true, value: row => metrics.findIndex(([key]) => key === row.priority),
      render: row => <RdvUrbPriority priority={row.priority}/> },
    { key: "title", header: "Alerta", sortable: true, render: row => <>
      <div className={row.unread ? "font-semibold text-sidebar" : "font-medium"}>{row.title}</div>
      <div className="text-xs text-text-muted">{row.manual && <span className="font-medium text-primary">Manual · </span>}{row.message}</div>
      {scheduled && <small>Desde {rdvUrbAlertDate(row.available_on)}</small>}
    </> },
    { key: "company", header: "Empresa", sortable: true },
    { key: "module", header: "Módulo", sortable: true, value: row => RDV_URB_MODULES[row.module], render: row => RDV_URB_MODULES[row.module] },
    { key: "created_at", header: "Registrada", sortable: true, render: row => rdvUrbAlertDate(row.created_at) },
    { key: dateKey, header: history ? "Resuelta" : view === "snoozed" ? "Pospuesta hasta" : "Vencimiento",
      sortable: true, render: row => rdvUrbAlertDate(row[dateKey]) },
    { key: "status", header: "Estado", sortable: true, value: status, render: row =>
      <RdvStatusBadge variant={history ? "success" : row.unread ? "info" : "neutral"}>{status(row)}</RdvStatusBadge> },
    { key: "actions", header: "Acciones", render: row => <div className="rdv-urb-alert-actions">
      <button type="button" disabled={busy} className="bg-primary-soft text-primary" title="Ver registro" aria-label={`Ver registro de ${row.title}`} onClick={() => open(row)}><Eye size={17}/></button>
      {!history && admin && row.manual && <button className="bg-success-soft text-success" title="Resolver" aria-label="Resolver"
        disabled={busy} onClick={() => { setError(""); setClosing(row); }}><CircleCheck size={17}/></button>}
      {!history && !scheduled && (row.unread || view === "snoozed") &&
        <button className="bg-success-soft text-success" title="Marcar como leída" aria-label="Marcar como leída"
          disabled={busy} onClick={() => run(() => api.read(row.company_id, row.id))}><Check size={17}/></button>}
      {!history && !scheduled && row.module !== "security" &&
        <button className="bg-surface-muted text-primary" title="Posponer" aria-label="Posponer" disabled={busy}
          onClick={() => { setSelected(row); setError(""); }}><Clock size={16}/></button>}
    </div> },
  ];

  return <RdvUrbWorkspace contrast>
    <Link className="flex w-fit items-center gap-2" to={back.to} state={back.state}><ArrowLeft size={16}/>{back.label}</Link>
    <RdvUrbPageHeader title={<><BellRing className="rounded-lg bg-primary p-1.5 text-text-inverse" size={32}/>Centro de alertas</>}
      description="Seguimiento global de las empresas"
      actions={admin && <div className="flex items-center gap-2">
        <RdvUrbButton disabled={!companies.length} onClick={() => setCreating(true)}><Plus size={16}/>Nueva alerta</RdvUrbButton>
        <Link to="/administracion/alertas" state={adminState} title="Configuración de alertas" aria-label="Configuración de alertas" className="flex items-center gap-2">
        <Settings size={18}/><span className="hidden sm:inline">Configuración</span></Link></div>}/>
    <div className="rdv-urb-compact rdv-urb-alerts min-h-0 flex-1 space-y-3 overflow-auto">
      <div className="rdv-urb-alert-metrics">
        {metrics.map(([key, label, Icon, color]) => <button key={key} aria-pressed={view === "active" && priority === key}
          className="flex items-center gap-3 border border-border bg-surface text-left"
          onClick={() => { setView("active"); setPriority(key); }}>
          <Icon size={20} className={color}/>
          <span><strong className={`block text-xl tabular-nums ${color}`}>
            {alerts?.filter(row => !key || row.priority === key).length ?? "—"}
          </strong>{label}</span>
        </button>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">{Object.entries(admin ? { ...views, scheduled: "Programadas" } : views).map(([key, label]) =>
          <RdvUrbButton key={key} variant={view === key ? "primary" : "secondary"} aria-pressed={view === key}
            onClick={() => { setView(key); setPriority(""); }}>{label}</RdvUrbButton>)}</div>
        <div className="flex flex-wrap gap-2">
          {view === "active" && <RdvUrbButton variant="secondary" disabled={busy || !alerts?.some(row => row.unread)}
            onClick={() => run(() => api.readVisible(alerts))}><CheckCheck size={16}/>Marcar todas como leídas</RdvUrbButton>}
          <RdvUrbButton variant="secondary" aria-label="Actualizar alertas" title="Actualizar" onClick={rdvUrbRefreshNotifications}><RefreshCw size={15}/></RdvUrbButton>
        </div>
      </div>
      {error && !selected && <p role="alert" className="text-danger">{error}</p>}
      <RdvUrbNotificationTable key={view + scope} caption={scheduled ? "Programadas" : views[view]} columns={columns} request={request} rows={rows}
        onClear={() => setParams({}, { replace: true, state: { origin: adminState.origin } })}
        priority={priority} selectPriority={setPriority} history={view !== "active"}>
        <label className="min-w-0">Empresa
          <RdvSelect value={scope} name="company" onChange={event => {
            setParams(event.target.value ? { empresa: event.target.value } : {}, { replace: true, state: { origin: adminState.origin } });
            setPriority("");
          }} options={[
            { value: "", label: "Todas las empresas" },
            ...(admin ? [{ value: "global", label: "Seguridad global" }] : []),
            ...companies.map(company => ({ value: String(company.id), label: company.trade_name || company.name })),
          ]}/>
        </label>
      </RdvUrbNotificationTable>
    </div>
    {creating && <RdvUrbManualAlert companies={companies} initial={companies.some(c => String(c.id) === scope) ? scope : ""}
      close={() => setCreating(false)} saved={(company, date) => {
        setCreating(false);
        const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Mexico_City" });
        setView(date > today ? "scheduled" : "active");
        setPriority("");
        setParams({ empresa: company }, { replace: true, state: { origin: adminState.origin } });
        rdvUrbRefreshNotifications();
      }}/>}
    {closing && <RdvUrbDrawer centered label="Resolver alerta" onCancel={() => !busy && setClosing(null)}>
      <RdvSectionHeading icon={CircleCheck}>Resolver alerta</RdvSectionHeading>
      <p className="my-3">{closing.title} · {closing.company}</p>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <RdvUrbButton disabled={busy} variant="secondary" onClick={() => setClosing(null)}>Cancelar</RdvUrbButton>
        {closing.repeat !== "once" && <RdvUrbButton variant="danger" disabled={busy}
          onClick={() => run(() => api.resolve(closing, true))}>Finalizar serie</RdvUrbButton>}
        <RdvUrbButton disabled={busy} onClick={() => run(() => api.resolve(closing, false))}>
          {closing.repeat === "once" ? "Resolver" : "Resolver y programar siguiente"}
        </RdvUrbButton>
      </div>
    </RdvUrbDrawer>}
    {selected && <RdvUrbDrawer centered label="Posponer alerta" onCancel={() => !busy && setSelected(null)}>
      <RdvSectionHeading icon={Clock}>Posponer alerta</RdvSectionHeading>
      <p className="my-3">{selected.title} · {selected.message}</p>
      {error && <p className="text-danger" role="alert">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <RdvUrbButton disabled={busy} variant="secondary" onClick={() => setSelected(null)}>Cancelar</RdvUrbButton>
        {[1, 3, 7].map(days => <RdvUrbButton key={days} disabled={busy} onClick={() => run(() => api.snooze(selected.company_id, selected.id, days))}>
          {days} {days === 1 ? "día" : "días"}
        </RdvUrbButton>)}
      </div>
    </RdvUrbDrawer>}
  </RdvUrbWorkspace>;
}
