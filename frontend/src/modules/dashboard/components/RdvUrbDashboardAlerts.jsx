import {
  AlertTriangle,
  Info,
  CheckCircle2,
} from "lucide-react";

import RdvUrbDashboardCard from "./RdvUrbDashboardCard.jsx";


const ALERT_STYLES = {
  warning: {
    icon: AlertTriangle,
    container: "border-amber-200 bg-amber-50",
    text: "text-amber-800",
  },
  info: {
    icon: Info,
    container: "border-blue-200 bg-blue-50",
    text: "text-blue-800",
  },
};


export default function RdvUrbDashboardAlerts({ alerts }) {

  return (
    <RdvUrbDashboardCard
      title="Alertas"
      description="Situaciones que requieren atención"
    >

      {alerts.length === 0 ? (

        <div className="flex flex-col items-center gap-2 py-8 text-center">

          <CheckCircle2
            size={30}
            className="text-emerald-600"
          />

          <p className="text-sm font-medium">
            Sin alertas detectadas
          </p>

          <p className="text-xs text-text-muted">
            No se identificaron situaciones pendientes
            en los indicadores revisados.
          </p>

        </div>

      ) : (

        <div className="space-y-2">

          {alerts.map((alert) => {

            const style = ALERT_STYLES[alert.severity]
              ?? ALERT_STYLES.info;

            const Icon = style.icon;

            return (
              <div
                key={alert.code}
                className={`
                  flex items-center gap-3 rounded-lg
                  border p-3
                  ${style.container}
                  ${style.text}
                `}
              >

                <Icon
                  size={19}
                  className="shrink-0"
                />

                <p className="flex-1 text-xs font-medium">
                  {alert.title}
                </p>

                {alert.count > 0 && (
                  <span className="text-sm font-semibold tabular-nums">
                    {alert.count}
                  </span>
                )}

              </div>
            );
          })}

        </div>

      )}

    </RdvUrbDashboardCard>
  );
}
