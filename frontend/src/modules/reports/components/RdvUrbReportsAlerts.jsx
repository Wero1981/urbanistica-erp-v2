import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { RdvUrbPriority, useRdvUrbNotifications } from "../../notifications/index.js";
import RdvUrbReportsCard from "./RdvUrbReportsCard.jsx";

export default function RdvUrbReportsAlerts({ companyId }) {
  const { data: alerts, loading, error, reload } = useRdvUrbNotifications(
    companyId, companyId ? "company" : "idle"
  );

  if (!companyId) return null;

  return (
    <RdvUrbReportsCard
      title="Alertas activas"
      description="Estado actual de la empresa, independiente del periodo"
      actions={
        <Link
          className="shrink-0 text-xs font-medium text-primary hover:underline"
          to={`/alertas?empresa=${companyId}`}
        >
          Ver todas{alerts && ` (${alerts.length})`}
        </Link>
      }
    >
      {loading ? (
        <p role="status" className="text-xs text-text-muted">Consultando alertas…</p>
      ) : error ? (
        <div role="alert" className="text-xs text-danger">
          No se pudieron consultar las alertas.
          <button type="button" onClick={reload} className="ml-2 underline">Reintentar</button>
        </div>
      ) : alerts.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-sm">
          <CheckCircle2 size={30} className="text-success" />
          Sin alertas activas
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {alerts.slice(0, 5).map(alert => (
            <li key={alert.id} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 text-xs font-medium wrap-anywhere">{alert.title}</span>
              <RdvUrbPriority priority={alert.priority} />
            </li>
          ))}
        </ul>
      )}
    </RdvUrbReportsCard>
  );
}
