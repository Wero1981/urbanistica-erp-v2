import { FileClock } from "lucide-react";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvUrbDrawer from "../../../shared/components/workspace/RdvUrbDrawer.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";

function display(value) {
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (value === undefined) return "—";
  if (value === null || value === "") return "Sin valor";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const columns = [
  { key: "field", header: "Campo" },
  { key: "before", header: "Anterior" },
  { key: "after", header: "Nuevo" },
].map(column => ({ ...column, className: "wrap-anywhere" }));

export default function RdvUrbAuditDetail({ row, date, action, module, close }) {
  const fields = Object.keys({ ...row.old_values, ...row.new_values });
  const metadata = [
    ["Fecha y hora (CDMX)", date], ["Resultado", row.success ? "Exitoso" : "Fallido"],
    ["Usuario", row.username || "Sin identificar"], ["Empresa", row.company_name],
    ["Módulo", module], ["Acción", action], ["Dirección IP", row.ip_address],
    ["Navegador", row.user_agent], ["Modelo", row.model_name], ["Identificador", row.object_id],
  ];
  return <RdvUrbDrawer label="Detalle del evento" onCancel={close}>
    <div className="space-y-4">
      <RdvSectionHeading icon={FileClock}>Evento #{row.id}</RdvSectionHeading>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {metadata.map(([key, value]) => <div key={key}>
          <dt className="text-text-muted">{key}</dt>
          <dd className="font-medium wrap-anywhere">{value || "—"}</dd>
        </div>)}
      </dl>
      <p className="rounded bg-surface-muted p-3 wrap-anywhere">{row.description}</p>
      {fields.length ? <RdvDataTable compact caption="Valores registrados" rowKey="field" columns={columns}
        tableClassName="table-fixed" data={fields.map(field => ({
          field, before: display(row.old_values[field]), after: display(row.new_values[field]),
        }))}/> : <p className="text-text-muted">Este evento no incluye valores para comparar.</p>}
      <div className="flex justify-end"><RdvUrbButton onClick={close}>Cerrar</RdvUrbButton></div>
    </div>
  </RdvUrbDrawer>;
}
