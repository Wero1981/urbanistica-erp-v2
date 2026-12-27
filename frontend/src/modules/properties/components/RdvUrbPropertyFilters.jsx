import { BrushCleaning, Calendar, Car, Layers, MapPin, Map, Minimize2, Maximize2, Search } from "lucide-react";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";

export default function RdvUrbPropertyFilters({ vehicle, filters, onChange, types, results, empty }) {
  function change({ target: { name, value } }) {
    onChange({ ...filters, [name]: value, ...(!vehicle && name === "state" ? { municipality: "" } : {}) });
  }

  const selects = vehicle ? [
    ["type", "Tipo de vehículo", Car, results.types],
    ["brand", "Marca", Layers, results.brands],
    ["state", "Estado de registro", MapPin, results.states],
  ] : [
    ["type", "Tipo de inmueble", Layers, types.map(type => ({ value: String(type.id), label: type.name }))],
    ["state", "Estado", Map, results.states],
    ["municipality", "Municipio", MapPin, results.municipalities],
  ];

  return <div role="group" aria-label={vehicle ? "Filtros de vehículos" : "Filtros de inmuebles"}
    className="rdv-urb-property-filters rounded-lg border border-border bg-surface p-3">
    <label className="relative">
      <span className="sr-only">{vehicle ? "Buscar vehículo" : "Buscar inmueble"}</span>
      <Search size={16} className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-primary"/>
      <RdvInput compact id="property-search" type="search" name="search" className="w-full pl-8!"
        value={filters.search} onChange={change} placeholder={vehicle ? "Código, marca, NIV o placas" : "Código, nombre o ubicación"}/>
    </label>
    {selects.map(([name, label, Icon, choices]) => <label key={name}>
      <span><Icon size={14}/>{label}</span>
      <RdvSelect id={`property-${name}`} name={name} value={filters[name]} onChange={change}
        options={[{ value: "", label: name === "brand" ? "Todas" : "Todos" }, ...choices]}/>
    </label>)}
    {["minimum", "maximum"].map((name, index) => {
      const Icon = vehicle ? Calendar : index ? Maximize2 : Minimize2;
      return <label key={name}>
        <span><Icon size={14}/>{vehicle ? (index ? "Año máximo" : "Año mínimo") : (index ? "Máximo (m²)" : "Mínimo (m²)")}</span>
        <RdvInput compact id={`property-${name}`} name={name} className="w-full"
          type="number" min={vehicle ? 1886 : 0} step={vehicle ? 1 : 0.01} value={filters[name]} onChange={change}/>
      </label>;
    })}
    <RdvUrbButton variant="secondary" disabled={!Object.values(filters).some(Boolean)}
      onClick={() => onChange(empty)}><BrushCleaning size={15}/>Limpiar</RdvUrbButton>
    {results.invalidRange && <p role="alert" className="col-span-full text-danger">
      {vehicle ? "El año mínimo supera al máximo." : "La superficie mínima supera la máxima."}
    </p>}
  </div>;
}
