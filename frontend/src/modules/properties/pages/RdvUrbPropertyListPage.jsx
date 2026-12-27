import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbPageHeader from "../../../shared/components/workspace/RdvUrbPageHeader.jsx";
/** Listados patrimoniales con consulta accesible a todos los roles autorizados. */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { useRdvUrbCompany } from "../../companies/index.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";

import RdvUrbPropertyFilters from "../components/RdvUrbPropertyFilters.jsx";
import { RDV_URB_EMPTY_PROPERTY_FILTERS, RDV_URB_EMPTY_VEHICLE_FILTERS, rdvUrbFilterProperties, rdvUrbFilterVehicles } from "../utils/rdvUrbFilterProperties.js";
import { ArrowLeft, Building2, Car, Plus, ArrowDown, ArrowUp } from "lucide-react";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvUrbDrawer from "../../../shared/components/workspace/RdvUrbDrawer.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvTablePagination from "../../../shared/components/tables/RdvTablePagination.jsx";
import { rdvSortRows } from "../../../shared/utils/rdvSortRows.js";
import { rdvUrbPropertyColumns } from "../components/rdvUrbPropertyColumns.jsx";
import RdvUrbPropertyActions from "../components/RdvUrbPropertyActions.jsx";
import "../components/rdv-urb-property-list.css";
import useRdvUrbPropertyList from "../hooks/useRdvUrbPropertyList.js";
import useRdvUrbPropertyShortcuts from "../hooks/useRdvUrbPropertyShortcuts.js";

export default function RdvUrbPropertyListPage({ category = "property" }) {
  const { activeCompany } = useRdvUrbCompany();
  return <RdvUrbPropertyListScreen key={`${activeCompany?.id}-${category}`} companyId={activeCompany?.id} category={category} />;
}
function RdvUrbPropertyListScreen({ companyId, category }) {
  const { user, role } = useRdvUrbAuth();
  const navigate = useNavigate();
  const { records, types, loading, error, busy, remove, retry } = useRdvUrbPropertyList(companyId, category);
  const vehicle = category === "vehicle";
  const Icon = vehicle ? Car : Building2;
  const empty = vehicle ? RDV_URB_EMPTY_VEHICLE_FILTERS : RDV_URB_EMPTY_PROPERTY_FILTERS;
  const [filters, setFilters] = useState(empty);
  const [sort, setSort] = useState(null);
  const [size, setSize] = useState(10);
  const [requestedPage, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const plural = vehicle ? "Vehículos" : "Inmuebles";
  const singular = vehicle ? "vehículo" : "inmueble";
  const base = `/propiedades/${vehicle ? "vehiculos" : "inmuebles"}`;
  const canWrite = rdvUrbCanWrite(user.role, "propiedades");
  const typeNames = new Map(types.map((type) => [String(type.id), type.name]));
  useRdvUrbPropertyShortcuts({
    onNew: canWrite ? () => navigate(`${base}/nuevo`) : undefined,
    onCancel: () => navigate("/propiedades"), busy: busy || Boolean(selected),
  });
  const results = vehicle ? rdvUrbFilterVehicles(records, filters) : rdvUrbFilterProperties(records, typeNames, filters);
  const filtering = Object.values(filters).some(Boolean);
  const columns = rdvUrbPropertyColumns(vehicle, typeNames);
  const count = results.filtered.length;
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(count / size)));
  const rows = rdvSortRows(results.filtered, sort, columns).slice((page - 1) * size, page * size);
  const actions = { key: "actions", header: "Acciones", render: row =>
    <RdvUrbPropertyActions row={row} base={base} canWrite={canWrite} canRemove={role === "administrador"}
      busy={busy} remove={remove} more={setSelected}/> };

  function changeSort(next) {
    setSort(next);
    setPage(1);
  }

  return <RdvUrbWorkspace contrast>
    <Link to="/propiedades" className="inline-flex w-fit items-center gap-2 text-sm"><ArrowLeft size={15}/> Volver a Propiedades</Link>
    <RdvUrbPageHeader title={<><Icon size={32} className="rounded-lg bg-primary p-1.5 text-text-inverse"/>{plural}</>}
      description="Patrimonio de la empresa activa." actions={canWrite &&
        <Link to={`${base}/nuevo`} aria-keyshortcuts="Alt+n" className="flex items-center gap-2">
          <Plus size={16}/> Nuevo {singular} <kbd>Alt+N</kbd>
        </Link>}/>
    <div className="rdv-urb-compact rdv-urb-property-list min-h-0 flex-1 space-y-3 overflow-auto">
      <RdvUrbPropertyFilters vehicle={vehicle} filters={filters} empty={empty} types={types} results={results}
        onChange={next => { setFilters(next); setPage(1); }}/>
      <div className="rdv-urb-mobile-sort hidden items-center gap-2">
        <label htmlFor="property-sort">Ordenar</label>
        <RdvSelect id="property-sort" value={sort?.key ?? ""}
          options={[{ value: "", label: "Original" }, ...columns.map(({ key, header }) => ({ value: key, label: header }))]}
          onChange={({ target }) => changeSort(target.value ? { key: target.value, direction: "ascending" } : null)}/>
        <button type="button" className="rounded border border-border bg-surface" disabled={!sort}
          aria-label={sort?.direction === "ascending" ? "Orden descendente" : "Orden ascendente"}
          onClick={() => changeSort({ ...sort, direction: sort.direction === "ascending" ? "descending" : "ascending" })}>
          {sort?.direction === "descending" ? <ArrowDown size={16}/> : <ArrowUp size={16}/>}
        </button>
      </div>
      {error && <RdvUrbButton onClick={retry}>Reintentar</RdvUrbButton>}
      <RdvDataTable compact columns={[...columns, actions]} sort={sort} onSort={changeSort} data={rows}
        loading={loading} error={error} caption={`${plural} registrados`}
        emptyTitle={filtering ? `No se encontraron ${plural.toLowerCase()}` : `No hay ${plural.toLowerCase()} registrados`}/>
      {!loading && <RdvTablePagination page={page} size={size} count={count} total={records.length}
        label={plural.toLowerCase()} onPage={setPage} onSize={next => { setSize(next); setPage(1); }}/>}
    </div>
    {selected && <RdvUrbDrawer centered label="Más opciones" onCancel={() => setSelected(null)}>
      <div className="space-y-3">
        <h2 className="font-semibold">Datos para copiar</h2>
        {[["Código", selected.asset.code], ...(vehicle ? [["NIV", selected.vin], ["Placas", selected.plates]]
          : [["Clave catastral", selected.cadastral_key]])].map(([label, value]) => value &&
          <label key={label} className="block">{label}
            <input readOnly className="w-full rounded border border-border px-2" value={value} onFocus={event => event.target.select()}/>
          </label>)}
        <RdvUrbButton onClick={() => setSelected(null)}>Cerrar</RdvUrbButton>
      </div>
    </RdvUrbDrawer>}
  </RdvUrbWorkspace>;
}
