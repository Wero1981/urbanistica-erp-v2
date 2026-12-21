import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";

import RdvUrbDashboardCard from "./RdvUrbDashboardCard.jsx";

import {
  rdvUrbDashboardMoney,
  rdvUrbDashboardCompactMoney,
} from "../utils/rdvUrbDashboardFormats.js";

import {
  RDV_URB_DASHBOARD_COLORS,
} from "../utils/rdvUrbDashboardColors.js";

import { Building2 } from "lucide-react";

import RdvUrbDashboardEmpty from "./RdvUrbDashboardEmpty.jsx";

export default function RdvUrbPropertyChart({
  patrimonial,
  distribution,
}) {
    const assetCount =
    patrimonial.properties.count
    + patrimonial.vehicles.count;

    const withoutValue =
    patrimonial.properties.without_value
    + patrimonial.vehicles.without_value;

  const data = [
    ...distribution.map((item) => ({
      id: `property-${item.id}`,
      name: item.name,
      value: Number(item.value),
    })),
    {
      id: "vehicles",
      name: "Vehículos",
      value: Number(patrimonial.vehicles.value),
    },
  ]
    .filter((item) => item.value > 0)
    .map((item, index) => ({
      ...item,
      color: RDV_URB_DASHBOARD_COLORS[
        index % RDV_URB_DASHBOARD_COLORS.length
      ],
    }));

  return (
    <RdvUrbDashboardCard
      title="Distribución patrimonial"
      description="Valor de adquisición registrado"
      className="h-full"
    >

      <div className="text-center">

        <p className="text-2xl font-bold tracking-tight tabular-nums text-primary">
          {rdvUrbDashboardMoney(patrimonial.total_value)}
        </p>

      </div>

      {data.length === 0 ? (

        <RdvUrbDashboardEmpty
            icon={Building2}
            title={
                assetCount === 0
                ? "Sin patrimonio registrado"
                : withoutValue > 0
                    ? "Valores de adquisición pendientes"
                    : "Sin valor patrimonial positivo"
            }
            description={
                assetCount === 0
                ? "La empresa todavía no tiene inmuebles ni vehículos registrados."
                : withoutValue > 0
                    ? `${withoutValue} activos no tienen valor de adquisición registrado.`
                    : "Los activos registrados no presentan valores de adquisición positivos."
            }
            />

      ) : (

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">

          {/* Gráfica */}

          <div className="h-[150px] w-[145px] shrink-0">

            <ResponsiveContainer width="100%" height="100%">

              <PieChart>

                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={40}
                  outerRadius={65}
                  paddingAngle={2}
                  stroke="none"
                >
                  {data.map((item) => (
                    <Cell
                      key={item.id}
                      fill={item.color}
                    />
                  ))}
                </Pie>

                <Tooltip
                  formatter={rdvUrbDashboardMoney}
                />

              </PieChart>

            </ResponsiveContainer>

          </div>

          {/* Distribución por tipo */}

          <div className="min-w-[145px] flex-1 space-y-2">

            {data.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 text-xs"
                title={`${item.name}: ${rdvUrbDashboardMoney(item.value)}`}
              >

                <div className="flex min-w-0 items-center gap-1.5">

                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <span className="truncate">
                    {item.name}
                  </span>

                </div>

                <span className="shrink-0 font-semibold tabular-nums">
                  {rdvUrbDashboardCompactMoney(item.value)}
                </span>

              </div>
            ))}

          </div>

        </div>

      )}

      {/* Resumen patrimonial */}

      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-center">

        <div>
          <p className="text-xs text-text-muted">
            Inmuebles
          </p>

          <p className="mt-1 text-sm font-semibold tabular-nums">
            {rdvUrbDashboardMoney(patrimonial.properties.value)}
          </p>
        </div>

        <div className="border-l border-border">
          <p className="text-xs text-text-muted">
            Vehículos
          </p>

          <p className="mt-1 text-sm font-semibold tabular-nums">
            {rdvUrbDashboardMoney(patrimonial.vehicles.value)}
          </p>
        </div>

      </div>

      {withoutValue > 0 && data.length > 0 && (

        <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">

            {withoutValue} activos sin valor de adquisición.
            El patrimonio mostrado puede estar incompleto.

        </div>

        )}

    </RdvUrbDashboardCard>
  );
}
