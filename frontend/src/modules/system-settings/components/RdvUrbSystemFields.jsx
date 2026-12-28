import RdvDataField from "../../../shared/components/ui/RdvDataField.jsx";

export default function RdvUrbSystemFields({ fields }) {
  return <dl className="grid gap-x-5 gap-y-3 wrap-anywhere sm:grid-cols-2 xl:grid-cols-3">
    {fields.map(([label, value]) => <RdvDataField key={label} label={label}
      value={typeof value === "boolean" ? (value ? "Sí" : "No") : value}
      emptyText="Pendiente de configuración"/>)}
  </dl>;
}
