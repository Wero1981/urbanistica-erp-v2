import RdvUrbDashboardCard from "./RdvUrbDashboardCard.jsx";

import {
  rdvUrbDashboardMoney,
  rdvUrbDashboardPercent,
} from "../utils/rdvUrbDashboardFormats.js";

import { Receipt } from "lucide-react";

import RdvUrbDashboardEmpty from "./RdvUrbDashboardEmpty.jsx";


export default function RdvUrbExpenseChart({ categories }) {

  const data = categories
    .map((category) => ({
      ...category,
      total: Number(category.total),
    }))
    .filter((category) => category.total > 0)
    .sort((a, b) => b.total - a.total);

  const total = data.reduce(
    (sum, category) => sum + category.total,
    0
  );

  return (
    <RdvUrbDashboardCard
      title="Gastos por categoría"
      description="Distribución de los gastos registrados"
      className="h-full"
    >

      <div className="mb-3">

        <p className="text-xs text-text-muted">
          Total de gastos
        </p>

        <p className="text-xl font-bold tabular-nums text-red-700">
          {rdvUrbDashboardMoney(total)}
        </p>

      </div>

      {data.length === 0 ? (

        <RdvUrbDashboardEmpty
            icon={Receipt}
            title="Sin gastos registrados"
            description="No existen gastos asociados al periodo seleccionado."
            />

      ) : (

        <div className="max-h-[220px] space-y-3 overflow-y-auto pr-1">

          {data.map((category) => {

            const percentage =
              category.total / total * 100;

            return (
              <div key={category.id}>

                <div className="mb-1 flex items-center justify-between gap-2 text-xs">

                  <span
                    className="truncate font-medium"
                    title={category.name}
                  >
                    {category.name}
                  </span>

                  <span className="shrink-0 font-semibold tabular-nums">
                    {rdvUrbDashboardMoney(category.total)}
                  </span>

                </div>

                <div className="flex items-center gap-2">

                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">

                    <div
                      className="h-full rounded-full bg-red-400"
                      style={{
                        width: `${percentage}%`,
                      }}
                    />

                  </div>

                  <span className="w-14 text-right text-[11px] text-text-muted">
                    {rdvUrbDashboardPercent(percentage)}
                  </span>

                </div>

              </div>
            );
          })}

        </div>

      )}

    </RdvUrbDashboardCard>
  );
}
