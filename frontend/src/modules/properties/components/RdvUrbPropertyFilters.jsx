import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import { RDV_URB_EMPTY_PROPERTY_FILTERS } from "../utils/rdvUrbFilterProperties.js";

export default function RdvUrbPropertyFilters({ filters, onChange, types, results, total, loading }) {
  function change({ target: { name, value } }) {
    onChange({ ...filters, [name]: value, ...(name === "state" ? { municipality: "" } : {}) });
  }

  function select(name, label, options) {
    return <label className="min-w-0 flex-1 basis-36">{label}
      <RdvSelect id={`property-${name}`} name={name} value={filters[name]} onChange={change}
        options={[{ value: "", label: "Todos" }, ...options]}/>
    </label>;
  }

  return <div role="group" aria-label="Filtros de inmuebles" className="flex w-full min-w-0 flex-wrap items-end gap-2">
    <div className="min-w-0 flex-auto basis-64">
      <RdvInput label="Buscar inmueble" id="property-search" type="search" name="search"
        value={filters.search} onChange={change} placeholder="Código, nombre, tipo, ubicación o clave catastral"/>
    </div>
    {select("type", "Tipo de inmueble", types.map(type => ({ value: String(type.id), label: type.name })))}
    {select("state", "Estado", results.states)}
    {select("municipality", "Municipio", results.municipalities)}
    {["minimum", "maximum"].map(name => <div key={name} className="min-w-0 flex-1 basis-32">
      <RdvInput id={`property-${name}`} label={name === "minimum" ? "Mínimo (m²)" : "Máximo (m²)"}
        type="number" min="0" step="0.01" name={name} value={filters[name]} onChange={change}/>
    </div>)}
    <RdvUrbButton variant="secondary" disabled={!Object.values(filters).some(Boolean)}
      onClick={() => onChange(RDV_URB_EMPTY_PROPERTY_FILTERS)}>Limpiar filtros</RdvUrbButton>
    {!loading && <span role="status" className="py-1.5">{results.filtered.length} de {total} inmuebles</span>}
    {results.invalidRange && <p role="alert" className="w-full text-danger">La superficie mínima supera la máxima.</p>}
  </div>;
}
