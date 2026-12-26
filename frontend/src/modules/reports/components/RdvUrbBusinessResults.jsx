import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
  Tooltip,
} from "recharts";

import RdvUrbReportsCard from "./RdvUrbReportsCard.jsx";

import { BriefcaseBusiness } from "lucide-react";

import RdvUrbReportsEmpty from "./RdvUrbReportsEmpty.jsx";

import {
  rdvUrbReportsMoney,
  rdvUrbReportsCompactMoney,
} from "../utils/rdvUrbReportsFormats.js";

import {
  RDV_URB_OPERATING_COLORS,
} from "../utils/rdvUrbReportsColors.js";


export default function RdvUrbBusinessResults({
     businesses,
    businessCount = 0,
}) {

  const data = businesses.map((business) => ({
    ...business,
    income: Number(business.income),
    expenses: Number(business.expenses),
    profit: Number(business.profit),
  }));

  const height = Math.max(240, data.length * 45);

  return (
    <RdvUrbReportsCard
      title="Resultados por negocio"
      description="Resultado operativo del periodo seleccionado"
    >

      {data.length === 0 ? (

       <RdvUrbReportsEmpty
            icon={BriefcaseBusiness}
            title={
                businessCount === 0
                ? "Sin negocios registrados"
                : "Negocios sin actividad"
            }
            description={
                businessCount === 0
                ? "La empresa todavía no tiene negocios registrados."
                : "No existen movimientos de negocios en el periodo seleccionado."
            }
         />

      ) : (

        <div className="max-h-[420px] overflow-y-auto">

          <div style={{ height }}>

            <ResponsiveContainer width="100%" height="100%">

              <BarChart
                data={data}
                layout="vertical"
                margin={{
                  top: 5,
                  right: 15,
                  bottom: 5,
                  left: 5,
                }}
              >

                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  type="number"
                  tickFormatter={rdvUrbReportsCompactMoney}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  type="category"
                  dataKey="name"
                  width={145}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />

                <Tooltip
                  formatter={(value) =>
                    rdvUrbReportsMoney(value)
                  }
                />

                <ReferenceLine
                  x={0}
                  stroke="#94a3b8"
                />

                <Bar
                  dataKey="profit"
                  name="Resultado operativo"
                  maxBarSize={25}
                  radius={3}
                >
                  {data.map((business) => (
                    <Cell
                      key={business.id}
                      fill={
                        business.profit < 0
                          ? RDV_URB_OPERATING_COLORS.loss
                          : RDV_URB_OPERATING_COLORS.profit
                      }
                    />
                  ))}
                </Bar>

              </BarChart>

            </ResponsiveContainer>

          </div>

        </div>

      )}

    </RdvUrbReportsCard>
  );
}
