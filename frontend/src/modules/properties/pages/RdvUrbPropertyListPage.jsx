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
import { RDV_URB_EMPTY_PROPERTY_FILTERS, rdvUrbFilterProperties } from "../utils/rdvUrbFilterProperties.js";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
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
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(RDV_URB_EMPTY_PROPERTY_FILTERS);
  const vehicle = category === "vehicle";
  const plural = vehicle ? "Vehículos" : "Inmuebles";
  const singular = vehicle ? "vehículo" : "inmueble";
  const base = `/propiedades/${vehicle ? "vehiculos" : "inmuebles"}`;
  const canWrite = rdvUrbCanWrite(user.role, "propiedades");
  const typeNames = new Map(types.map((type) => [String(type.id), type.name]));
  useRdvUrbPropertyShortcuts({ onNew: canWrite ? () => navigate(`${base}/nuevo`) : undefined, onCancel: () => navigate("/propiedades"), busy });
  const query = search.trim().toLocaleLowerCase("es-MX");
  const results = vehicle ? null : rdvUrbFilterProperties(records, typeNames, filters);
  const filtering = vehicle ? Boolean(query) : Object.values(filters).some(Boolean);
  const filtered = results?.filtered ?? records.filter((row) => [row.asset?.code, row.asset?.name, typeNames.get(String(row.property_type)), row.street, row.neighborhood, row.municipality, row.brand, row.model, row.vin, row.plates].some((value) => String(value ?? "").toLocaleLowerCase("es-MX").includes(query)));
  const columns = vehicle ? [
    { key: "brand", header: "Marca" }, { key: "model", header: "Línea / modelo" },
    { key: "year", header: "Año" }, { key: "vin", header: "NIV" }, { key: "plates", header: "Placas" },
  ] : [
    { key: "code", header: "Código", render: (row) => row.asset.code },
    { key: "name", header: "Inmueble", render: (row) => row.asset.name },
    { key: "type", header: "Tipo", render: (row) => typeNames.get(String(row.property_type)) ?? "—" },
    { key: "address", header: "Ubicación", render: (row) => [row.street, row.exterior_number, row.neighborhood, row.municipality].filter(Boolean).join(", ") || "—" },
    { key: "land_area", header: "Superficie (m²)" },
  ];
  columns.push({ key: "actions", header: "Acciones", render: (row) => <div className="flex flex-wrap gap-2">
    <Link to={`${base}/${row.id}`} className="rounded-lg border px-3 py-1.5 text-sm">Ver información</Link>
    {canWrite && <Link to={`${base}/${row.id}/editar`} className="rounded-lg border px-3 py-1.5 text-sm">Editar</Link>}
    {role === "administrador" && <button type="button" disabled={busy} onClick={() => remove(row)} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700">Dar de baja</button>}
  </div> });
  return <RdvUrbWorkspace contrast={!vehicle}>
    <Link to="/propiedades" className="text-sm text-slate-600">← Volver a Propiedades</Link>
    <RdvUrbPageHeader title={plural} description="Patrimonio de la empresa activa." actions={canWrite && <Link to={`${base}/nuevo`} aria-keyshortcuts="Alt+n" className="rounded bg-primary px-2 py-1 text-white">Nuevo {singular} <kbd>Alt+N</kbd></Link>} />
    <div className="rdv-urb-compact min-h-0 flex-1 overflow-auto">
    <RdvDataTable compact columns={columns} data={filtered} loading={loading} error={error} caption={`${plural} registrados`} emptyTitle={filtering ? `No se encontraron ${plural.toLowerCase()}` : `No hay ${plural.toLowerCase()} registrados`} toolbar={<>
      {vehicle ? <RdvInput id="property-search" type="search" aria-label={`Buscar ${plural.toLowerCase()}`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por marca, modelo, NIV o placas" className="sm:max-w-md" /> :
        <RdvUrbPropertyFilters filters={filters} onChange={setFilters} types={types}
          results={results} total={records.length} loading={loading}/> }
      {error && <button type="button" disabled={loading} onClick={retry} className="rounded-xl border px-4 py-2 text-sm">Reintentar</button>}
    </>} />
    </div>
  </RdvUrbWorkspace>;
}
