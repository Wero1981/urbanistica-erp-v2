import { Building2, Car, House, LandPlot, MapPin, Store, Warehouse } from "lucide-react";
import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";

const area = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kinds = [
  [/bodega|almacén/i, Warehouse, "neutral"], [/casa/i, House, "success"],
  [/local|comercial/i, Store, "info"], [/terreno|lote/i, LandPlot, "warning"],
];

function kind(name) {
  return kinds.find(([pattern]) => pattern.test(name)) ?? [null, Building2, "neutral"];
}

export function rdvUrbPropertyColumns(vehicle, typeNames) {
  const type = row => typeNames.get(String(row.property_type)) ?? row.property_type_name;
  const address = row => [row.street, row.exterior_number, row.neighborhood, row.municipality].filter(Boolean).join(", ");
  const code = { key: "code", header: "Código", value: row => row.asset.code, render: row => {
    const Icon = vehicle ? Car : kind(type(row))[1];
    return <span className="inline-flex items-center gap-2 rounded-md bg-secondary-soft px-2 py-1 font-semibold text-primary">
      <Icon className="shrink-0" size={17}/>{row.asset.code}
    </span>;
  } };
  const columns = vehicle ? [
    code, { key: "brand", header: "Marca" }, { key: "model", header: "Línea / modelo" },
    { key: "year", header: "Año", numeric: true }, { key: "plates", header: "Placas" },
    { key: "vin", header: "NIV", render: row => row.vin?.length > 10
      ? <span title={row.vin} aria-label={row.vin}>{row.vin.slice(0, 4)}…{row.vin.slice(-4)}</span> : row.vin || "—" },
  ] : [
    code, { key: "name", header: "Inmueble", value: row => row.asset.name, render: row => row.asset.name },
    { key: "type", header: "Tipo", value: type, render: row => {
      const [, Icon, variant] = kind(type(row));
      return <RdvStatusBadge variant={variant}><Icon size={15} className="mr-1 shrink-0"/>{type(row) || "—"}</RdvStatusBadge>;
    } },
    { key: "address", header: "Ubicación", value: address, render: row => address(row)
      ? <span className="inline-flex items-center gap-1"><MapPin size={15} className="shrink-0 text-primary"/>{address(row)}</span> : "—" },
    { key: "land_area", header: "Superficie (m²)", numeric: true, render: row =>
      row.land_area == null || row.land_area === "" ? "—" :
        <span className="inline-block rounded-md bg-surface-muted px-2 py-1 font-semibold whitespace-nowrap tabular-nums">
          {area.format(row.land_area)} m²
        </span> },
  ];
  return columns.map(column => ({ ...column, sortable: true }));
}
