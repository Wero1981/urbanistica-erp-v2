import { useState } from "react";
import { Search, ArrowUpDown } from "lucide-react";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvTablePagination from "../../../shared/components/tables/RdvTablePagination.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import { rdvSortRows } from "../../../shared/utils/rdvSortRows.js";
import { RDV_URB_MODULES, RDV_URB_PRIORITIES, rdvUrbOptions } from "../utils/rdvUrbNotifications.js";
import "./rdv-urb-notifications.css";

const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export default function RdvUrbNotificationTable({ rows = [], columns, caption, request, priority = "", selectPriority, onClear, rules, history, children }) {
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState(null);
  const [size, setSize] = useState(10);
  const [requested, setPage] = useState(1);
  const state = rules ? { active: "Activas", disabled: "Inactivas" } : { unread: "Sin leer", read: "Leídas" };
  const query = normalize(filters.search ?? "");
  const filtered = rows.filter(row => {
    const status = rules ? (row.is_active ? "active" : "disabled") : (row.unread ? "unread" : "read");
    return (!priority || priority === row.priority) && (!filters.module || filters.module === row.module)
      && (!filters.status || filters.status === status)
      && normalize([row.company, row.name, row.title, row.message, row.code, RDV_URB_MODULES[row.module]].join(" ")).includes(query);
  });
  const page = Math.min(requested, Math.max(1, Math.ceil(filtered.length / size)));
  const data = rdvSortRows(filtered, sort, columns).slice((page - 1) * size, page * size);
  function change(event) {
    const { name, value } = event.target;
    if (name === "priority") selectPriority(value);
    else setFilters({ ...filters, [name]: value });
    setPage(1);
  }
  function select(name, label, values) {
    return <label className="min-w-0">{label}
      <RdvSelect name={name} value={name === "priority" ? priority : filters[name] ?? ""} onChange={change}
        options={[{ value: "", label: name === "priority" ? "Todas" : "Todos" }, ...rdvUrbOptions(values)]}/>
    </label>;
  }
  const sortable = columns.filter(column => column.sortable);
  return <>
    <div className="rdv-urb-alert-filters rounded-lg border border-border bg-surface p-3">
      {children}
      <label className="min-w-0 grow basis-56">
        <span className="flex items-center gap-1"><Search size={14}/> Buscar</span>
        <RdvInput compact type="search" name="search" className="w-full" placeholder={rules ? "Nombre o código de regla" : "Alerta, registro o módulo"}
          value={filters.search ?? ""} onChange={change}/>
      </label>
      {select("module", "Módulo", Object.fromEntries(Object.entries(RDV_URB_MODULES).filter(([key]) => filters.module === key || rows.some(row => row.module === key))))}
      {select("priority", "Prioridad", RDV_URB_PRIORITIES)}
      {!history && select("status", "Estado", state)}
      <RdvUrbButton variant="secondary" onClick={() => { setFilters({}); selectPriority(""); setPage(1); onClear?.(); }}>Limpiar</RdvUrbButton>
    </div>
    <div className="rdv-urb-alert-sort hidden items-center gap-2">
      <label htmlFor="alert-sort">Ordenar</label>
      <RdvSelect id="alert-sort" options={[{ value: "", label: "Original" }, ...sortable.map(c => ({ value: c.key, label: c.header }))]}
        value={sort?.key ?? ""} onChange={e => { setSort(e.target.value ? { key: e.target.value, direction: "ascending" } : null); setPage(1); }}/>
      <button aria-label="Invertir orden" disabled={!sort} onClick={() => setSort({ ...sort, direction: sort.direction === "ascending" ? "descending" : "ascending" })}><ArrowUpDown size={16}/></button>
    </div>
    {request.error && <RdvUrbButton onClick={request.reload}>Reintentar</RdvUrbButton>}
    <RdvDataTable compact data={data} rowKey={rules ? "code" : "id"} columns={columns} caption={caption}
      sort={sort} onSort={next => { setSort(next); setPage(1); }} loading={request.loading} error={request.error}
      emptyTitle={rows.length ? "Sin coincidencias con los filtros" : "Sin registros en esta vista"}/>
    {!request.loading && !request.error && <RdvTablePagination page={page} size={size} count={filtered.length} total={rows.length}
      label={rules ? "reglas" : "alertas"} onPage={setPage} onSize={next => { setSize(next); setPage(1); }}/>}
  </>;
}
