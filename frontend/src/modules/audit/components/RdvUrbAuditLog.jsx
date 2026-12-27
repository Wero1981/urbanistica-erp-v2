import { History, ChevronLeft, ChevronRight, Eye, Search, RefreshCw } from "lucide-react";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import useRdvUrbAuditLog from "../hooks/useRdvUrbAuditLog.js";
import RdvUrbAuditDetail from "./RdvUrbAuditDetail.jsx";

const dateFormat = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City", day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

export default function RdvUrbAuditLog() {
  const { filters, change, search, clear, data, error, loading, page, go, selected, setSelected } = useRdvUrbAuditLog();
  const fields = [
    ["username", "Usuario"], ["company", "Empresa"],
    ["module", "Módulo", data.modules ?? {}], ["action", "Acción", data.actions ?? {}],
    ["success", "Resultado", { true: "Exitoso", false: "Fallido" }],
    ["start", "Desde"], ["end", "Hasta"],
  ];
  const columns = [
    { key: "created_at", header: "Fecha y hora", className: "tabular-nums whitespace-nowrap",
      render: row => dateFormat.format(new Date(row.created_at)) },
    { key: "username", header: "Usuario", className: "font-medium break-all", render: row => row.username || "Sin identificar" },
    { key: "company_name", header: "Empresa", className: "wrap-anywhere", render: row => row.company_name || "—" },
    { key: "module", header: "Módulo", render: row => data.modules[row.module] },
    { key: "action", header: "Acción", render: row => data.actions[row.action] },
    { key: "success", header: "Resultado", render: row =>
      <RdvStatusBadge variant={row.success ? "success" : "danger"}>{row.success ? "Exitoso" : "Fallido"}</RdvStatusBadge> },
    { key: "ip_address", header: "Dirección IP", className: "tabular-nums wrap-anywhere" },
    { key: "detail", header: "Detalle", render: row =>
      <RdvUrbButton variant="ghost" aria-label={`Ver detalle del evento ${row.id}`} onClick={() => setSelected(row)}>
        <Eye size={16}/> Ver
      </RdvUrbButton> },
  ];

  return <section className="space-y-3 rounded-lg border border-border bg-surface p-3">
    <RdvSectionHeading icon={History}>Bitácora de auditoría</RdvSectionHeading>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-text-muted">Todas las empresas · Hora de Ciudad de México</p>
      <RdvUrbButton variant="secondary" disabled={loading} onClick={() => go(1)}>
        <RefreshCw size={14}/> Actualizar
      </RdvUrbButton>
    </div>
    <form onSubmit={search} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,145px),1fr))] items-end gap-2">
      {fields.map(([name, label, choices]) => {
        const props = { id: "audit-" + name, name, value: filters[name] ?? "", onChange: change };
        const date = name === "start" || name === "end";
        return <div key={name} className="min-w-0 space-y-1">
          <label htmlFor={props.id}>{label}</label>
          {choices ? <RdvSelect {...props} options={[
            { value: "", label: name === "action" ? "Todas" : "Todos" },
            ...Object.entries(choices).map(([value, label]) => ({ value, label })),
          ]}/> : <RdvInput compact {...props} className="w-full rounded border border-border px-2"
            type={date ? "date" : "search"} placeholder={date ? undefined : "Buscar…"}
            min={name === "end" ? filters.start : undefined} maxLength={name === "username" ? 150 : 255}/>}
        </div>;
      })}
      <div className="flex gap-1">
        <RdvUrbButton type="submit"><Search size={14}/> Filtrar</RdvUrbButton>
        <RdvUrbButton variant="secondary" onClick={clear}>Limpiar</RdvUrbButton>
      </div>
    </form>
    <RdvDataTable compact caption="Eventos de auditoría" columns={columns} loading={loading} error={error}
      data={error ? [] : data.results} emptyTitle="No hay eventos para esta consulta"/>
    {!loading && !error && <div className="flex flex-wrap items-center justify-between gap-2 text-text-muted">
      <span role="status">{data.count} {data.count === 1 ? "evento" : "eventos"} · Página {page} de {data.pages}</span>
      <div className="flex gap-2">
        <RdvUrbButton variant="secondary" disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft size={14}/> Anterior</RdvUrbButton>
        <RdvUrbButton variant="secondary" disabled={page >= data.pages} onClick={() => go(page + 1)}>Siguiente <ChevronRight size={14}/></RdvUrbButton>
      </div>
    </div>}
    {selected && <RdvUrbAuditDetail row={selected} date={dateFormat.format(new Date(selected.created_at))}
      action={data.actions[selected.action]} module={data.modules[selected.module]} close={() => setSelected(null)}/>}
  </section>;
}
