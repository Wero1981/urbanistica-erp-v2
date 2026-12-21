import { ChartNoAxesCombined } from "lucide-react";

import {
  ResponsiveContainer,
  ComposedChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Bar,
  Line,
  ReferenceLine,
} from "recharts";

import RdvUrbDashboardCard from "./RdvUrbDashboardCard.jsx";
import RdvUrbDashboardEmpty from "./RdvUrbDashboardEmpty.jsx";

import {
  rdvUrbDashboardMoney,
  rdvUrbDashboardCompactMoney,
  rdvUrbDashboardMonth,
} from "../utils/rdvUrbDashboardFormats.js";

import {
  RDV_URB_OPERATING_COLORS,
} from "../utils/rdvUrbDashboardColors.js";


export default function RdvUrbOperatingChart({ monthly }) {

  const data = monthly.map((item) => ({
    month: rdvUrbDashboardMonth(item.month),
    income: Number(item.income),
    expenses: Number(item.expenses),
    profit: Number(item.profit),
  }));

  const hasMovements = data.some(
    (item) => item.income > 0 || item.expenses > 0
  );

  return (
    <RdvUrbDashboardCard
      title="Evolución operativa"
      description="Ingresos, gastos y resultado mensual"
      className="h-full"
    >

      {!hasMovements ? (

        <RdvUrbDashboardEmpty
          icon={ChartNoAxesCombined}
          title="Sin actividad operativa"
          description="No existen ingresos ni gastos registrados en el periodo seleccionado."
          className="min-h-[180px]"
        />

      ) : (

        <div className="h-[240px] w-full">

          <ResponsiveContainer width="100%" height="100%">

            <ComposedChart
              data={data}
              margin={{
                top: 8,
                right: 10,
                bottom: 0,
                left: 0,
              }}
            >

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />

              <XAxis
                dataKey="month"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tickFormatter={rdvUrbDashboardCompactMoney}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={65}
              />

              <Tooltip
                formatter={rdvUrbDashboardMoney}
                contentStyle={{
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />

              <Legend
                iconType="circle"
                wrapperStyle={{ fontSize: 11 }}
              />

              <ReferenceLine
                y={0}
                stroke="#94a3b8"
              />

              <Bar
                dataKey="income"
                name="Ingresos"
                fill={RDV_URB_OPERATING_COLORS.income}
                radius={[3, 3, 0, 0]}
                maxBarSize={42}
              />

              <Bar
                dataKey="expenses"
                name="Gastos"
                fill={RDV_URB_OPERATING_COLORS.expenses}
                radius={[3, 3, 0, 0]}
                maxBarSize={42}
              />

              <Line
                type="linear"
                dataKey="profit"
                name="Resultado operativo"
                stroke={RDV_URB_OPERATING_COLORS.profit}
                strokeWidth={2.5}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />

            </ComposedChart>

          </ResponsiveContainer>

        </div>

      )}

    </RdvUrbDashboardCard>
  );
}
