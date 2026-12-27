import {
  ArrowDownRight,
  ArrowUpRight,
  Wallet,
  Percent,
} from "lucide-react";

import {
  rdvUrbReportsMoney,
  rdvUrbReportsPercent,
} from "../utils/rdvUrbReportsFormats.js";


function KpiCard({
  label,
  value,
  description,
  icon: Icon,
  color,
  accent,
  valueColor,
}) {
  return (
    <article
      className={`
        min-w-0 rounded-xl border border-border
        border-t-[3px] bg-surface p-3 shadow-sm
        ${accent}
      `}
    >

      <div className="flex items-center justify-between gap-2">

        <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">
          {label}
        </span>

        <div className={`rounded-lg p-1.5 ${color}`}>
          <Icon size={18} />
        </div>

      </div>

      <div
        className={`
          mt-1.5 text-2xl font-bold
          tracking-tight tabular-nums
          2xl:text-3xl
          ${valueColor}
        `}
      >
        {value}
      </div>

      <p className="mt-1 text-[11px] text-text-muted">
        {description}
      </p>

    </article>
  );
}


export default function RdvUrbReportsKpis({ operating }) {

  const expenseRate = Number(operating.income) > 0
    ? rdvUrbReportsPercent(100 * Number(operating.expenses) / Number(operating.income))
    : null;
  const hasLoss = Number(operating.profit) < 0;

  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">

      <KpiCard
        label="Ingresos registrados"
        value={rdvUrbReportsMoney(operating.income)}
        description="Ingresos del periodo"
        icon={ArrowUpRight}
        color="bg-emerald-50 text-emerald-700"
        accent="border-t-emerald-500"
        valueColor="text-emerald-700"
      />

      <KpiCard
        label="Gastos registrados"
        value={rdvUrbReportsMoney(operating.expenses)}
        description={expenseRate ? expenseRate + " de los ingresos" : "Gastos del periodo"}
        icon={ArrowDownRight}
        color="bg-red-50 text-red-700"
        accent="border-t-red-400"
        valueColor="text-red-700"
      />

      <KpiCard
        label="Resultado operativo"
        value={rdvUrbReportsMoney(operating.profit)}
        description={`Ingresos menos gastos · ${operating.movement_count} movimientos`}
        icon={Wallet}
        color={
          hasLoss
            ? "bg-red-50 text-red-700"
            : "bg-blue-50 text-blue-700"
        }
        accent={
          hasLoss
            ? "border-t-red-500"
            : "border-t-blue-500"
        }
        valueColor={
          hasLoss
            ? "text-red-700"
            : "text-blue-700"
        }
      />

      <KpiCard
        label="Margen operativo"
        value={rdvUrbReportsPercent(operating.profit_margin)}
        description="Resultado respecto a ingresos"
        icon={Percent}
        color="bg-violet-50 text-violet-700"
        accent="border-t-violet-500"
        valueColor={
          hasLoss
            ? "text-red-700"
            : "text-violet-700"
        }
      />

    </section>
  );
}
