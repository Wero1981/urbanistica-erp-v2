import { ChevronLeft, ChevronRight, Clock, MonitorCheck, MonitorOff, RefreshCw, Search } from "lucide-react";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import useRdvUrbConnections from "../hooks/useRdvUrbConnections.js";

const states = {
  online: { label: "En línea", variant: "success", icon: MonitorCheck },
  idle: { label: "Inactivo", variant: "warning", icon: Clock },
  disconnected: { label: "Desconectado", variant: "neutral", icon: MonitorOff },
};
const date = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City", dateStyle: "short", timeStyle: "medium", hourCycle: "h23",
});
const columns = [
  { key: "username", header: "Usuario", className: "font-medium break-all" },
  { key: "company_name", header: "Empresa", render: row => row.company_name || "—" },
  { key: "ip_address", header: "Dirección IP", className: "tabular-nums wrap-anywhere" },
  { key: "operating_system", header: "Sistema operativo", render: row => row.operating_system || "—" },
  { key: "browser", header: "Navegador", render: row => row.browser || "—" },
  { key: "started_at", header: "Inicio de conexión", render: row => date.format(new Date(row.started_at)) },
  { key: "last_seen", header: "Última conexión", render: row => date.format(new Date(row.last_seen)) },
  { key: "status", header: "Estado", render: row =>
    <RdvStatusBadge variant={states[row.status].variant}>{states[row.status].label}</RdvStatusBadge> },
];

export default function RdvUrbConnections() {
  const { data, loading, error, search, go } = useRdvUrbConnections();
  const page = data?.page ?? 1;
  return <section aria-label="Equipos conectados" className="space-y-3 rounded-lg border border-border bg-surface p-3">
    <div className="grid gap-2 sm:grid-cols-3">
      {Object.entries(states).map(([key, { icon: Icon, label, variant }]) =>
        <div key={key} className="flex items-center justify-between rounded-lg border border-border p-3">
          <RdvStatusBadge variant={variant}><Icon size={16} className="mr-2"/>{label}</RdvStatusBadge>
          <strong className="text-xl tabular-nums">{data?.counts[key] ?? "—"}</strong>
        </div>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-text-muted">Actualización cada 15 segundos · Hora de Ciudad de México</p>
      <RdvUrbButton variant="secondary" disabled={loading} onClick={() => go(page)}>
        <RefreshCw size={14}/> Actualizar
      </RdvUrbButton>
    </div>
    <form onSubmit={search} className="flex flex-wrap items-end gap-2">
      {["username", "company"].map(name => <div key={name} className="min-w-0 flex-auto space-y-1">
        <label htmlFor={"connection-" + name}>{name === "username" ? "Usuario" : "Empresa"}</label>
        <RdvInput compact id={"connection-" + name} name={name} type="search" placeholder="Buscar…"
          maxLength={name === "username" ? 150 : 255} className="w-full rounded border border-border px-2"/>
      </div>)}
      <div className="flex-auto space-y-1">
        <label htmlFor="connection-status">Estado</label>
        <RdvSelect id="connection-status" name="status" options={[{ value: "", label: "Todos" },
          ...Object.entries(states).map(([value, state]) => ({ value, label: state.label }))]}/>
      </div>
      <RdvUrbButton type="submit"><Search size={14}/> Filtrar</RdvUrbButton>
    </form>
    <RdvDataTable compact caption="Sesiones autenticadas" columns={columns} data={data?.results ?? []}
      loading={loading && !data} error={error} emptyTitle="No hay conexiones para esta consulta"/>
    {data && <div className="flex items-center justify-between gap-2">
      <span>Página {page} de {data.pages}</span>
      <div className="flex gap-2">
        <RdvUrbButton variant="secondary" disabled={loading || page <= 1} onClick={() => go(page - 1)}>
          <ChevronLeft size={14}/> Anterior</RdvUrbButton>
        <RdvUrbButton variant="secondary" disabled={loading || page >= data.pages} onClick={() => go(page + 1)}>
          Siguiente <ChevronRight size={14}/></RdvUrbButton>
      </div>
    </div>}
  </section>;
}
