import {
  ArrowDownRight,
  ArrowUpRight,
} from "lucide-react";

import RdvUrbDashboardCard from "./RdvUrbDashboardCard.jsx";

import {
  rdvUrbDashboardMoney,
  rdvUrbDashboardDate,
} from "../utils/rdvUrbDashboardFormats.js";

import { History } from "lucide-react";

import RdvUrbDashboardEmpty from "./RdvUrbDashboardEmpty.jsx";

export default function RdvUrbRecentMovements({
  movements,
}) {

  return (
    <RdvUrbDashboardCard
      title="Movimientos recientes"
      description="Últimas operaciones del periodo"
    >

      {movements.length === 0 ? (

        <RdvUrbDashboardEmpty
            icon={History}
            title="Sin movimientos recientes"
            description="No se encontraron operaciones registradas en el periodo seleccionado."
            />

      ) : (

        <div className="overflow-x-auto">

          <table className="w-full text-left text-xs">

            <thead>
              <tr className="border-b border-border text-text-muted">
                <th className="px-2 py-2 font-medium">Fecha</th>
                <th className="px-2 py-2 font-medium">Negocio</th>
                <th className="px-2 py-2 font-medium">Concepto</th>
                <th className="px-2 py-2 text-right font-medium">
                  Importe
                </th>
              </tr>
            </thead>

            <tbody>

              {movements.map((movement) => {

                const isIncome = movement.kind === "income";

                const Icon = isIncome
                  ? ArrowUpRight
                  : ArrowDownRight;

                return (
                  <tr
                    key={movement.id}
                    className="border-b border-border last:border-0 hover:bg-slate-50"
                  >

                    <td className="whitespace-nowrap px-2 py-2.5">
                      {rdvUrbDashboardDate(movement.date)}
                    </td>

                    <td className="px-2 py-2.5 font-medium">
                      {movement.business}
                    </td>

                    <td className="max-w-[220px] px-2 py-2.5">

                      <p
                        className="truncate"
                        title={movement.description}
                      >
                        {movement.description || movement.category}
                      </p>

                      <p className="mt-0.5 text-text-muted">
                        {movement.category}
                      </p>

                    </td>

                    <td className="px-2 py-2.5">

                      <div
                        className={`
                          flex items-center justify-end gap-1
                          whitespace-nowrap font-medium tabular-nums
                          ${isIncome
                            ? "text-emerald-700"
                            : "text-red-700"}
                        `}
                      >
                        <Icon size={14} />

                        {isIncome ? "+" : "−"}

                        {rdvUrbDashboardMoney(movement.amount)}
                      </div>

                    </td>

                  </tr>
                );
              })}

            </tbody>

          </table>

        </div>

      )}

    </RdvUrbDashboardCard>
  );
}
