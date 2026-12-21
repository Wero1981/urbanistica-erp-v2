/**
 * Dashboard ejecutivo de Urbanística ERP V2.
 */

import { useState } from "react";

import {
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import RdvPageHeader from "../../../shared/components/layout/RdvPageHeader.jsx";

import {
  useRdvUrbCompany,
} from "../../companies/index.js";

import useRdvUrbDashboard from "../hooks/useRdvUrbDashboard.js";

import RdvUrbDashboardFilters from "../components/RdvUrbDashboardFilters.jsx";
import RdvUrbDashboardKpis from "../components/RdvUrbDashboardKpis.jsx";
import RdvUrbPatrimonialSummary from "../components/RdvUrbPatrimonialSummary.jsx";
import RdvUrbOperatingChart from "../components/RdvUrbOperatingChart.jsx";
import RdvUrbPropertyChart from "../components/RdvUrbPropertyChart.jsx";
import RdvUrbBusinessResults from "../components/RdvUrbBusinessResults.jsx";
import RdvUrbExpenseChart from "../components/RdvUrbExpenseChart.jsx";
import RdvUrbRecentMovements from "../components/RdvUrbRecentMovements.jsx";
import RdvUrbDashboardAlerts from "../components/RdvUrbDashboardAlerts.jsx";

import {
  rdvUrbGetDashboardPeriod,
} from "../utils/rdvUrbDashboardPeriods.js";

import {
  rdvUrbDashboardDate,
} from "../utils/rdvUrbDashboardFormats.js";


export default function RdvUrbDashboardPage() {

  const { activeCompany } = useRdvUrbCompany();

  const companyId = activeCompany?.id;

  const companyName =
    activeCompany?.trade_name
    || activeCompany?.name
    || "Empresa";

  const [period, setPeriod] = useState(
    () => rdvUrbGetDashboardPeriod("current_year")
  );

  const {
    data,
    loading,
    error,
    refresh,
  } = useRdvUrbDashboard(companyId, period);

  // Evita mostrar información de una consulta anterior.
  const summary = (
    data
    && String(data.company.id) === String(companyId)
    && data.period.start_date === period.startDate
    && data.period.end_date === period.endDate
  ) ? data : null;


  return (
    <div className="space-y-4">

      {/* Encabezado ejecutivo */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <RdvPageHeader
          title="Dashboard ejecutivo"
          description={companyName}
        />

        <RdvUrbDashboardFilters
          period={period}
          onPeriodChange={setPeriod}
          onRefresh={refresh}
          loading={loading}
        />

      </div>

      {/* Periodo consultado */}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">

        <span>
          Periodo:
          {" "}
          {rdvUrbDashboardDate(period.startDate)}
          {" — "}
          {rdvUrbDashboardDate(period.endDate)}
        </span>

        <span>
          Importes en MXN
        </span>

      </div>

      {/* Estado de carga */}

      {loading && (

        <div className="flex min-h-[350px] flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface">

          <LoaderCircle
            size={32}
            className="animate-spin text-primary"
          />

          <p className="text-sm text-text-muted">
            Consultando indicadores de la empresa...
          </p>

        </div>

      )}

      {/* Estado de error */}

      {!loading && error && (

        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5"
        >

          <div className="flex items-start gap-3">

            <AlertCircle
              size={22}
              className="shrink-0 text-red-600"
            />

            <div>

              <h2 className="text-sm font-semibold text-red-800">
                No fue posible consultar el Dashboard
              </h2>

              <p className="mt-1 text-sm text-red-700">
                {error}
              </p>

              <button
                type="button"
                onClick={refresh}
                className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700"
              >
                Reintentar
              </button>

            </div>

          </div>

        </div>

      )}

      {/* Indicadores ejecutivos */}

      {!loading && !error && summary && (

        <>

          {/* Indicadores principales */}

          <RdvUrbDashboardKpis
            operating={summary.operating}
          />

          {/* Resumen patrimonial */}

          <RdvUrbPatrimonialSummary
            patrimonial={summary.patrimonial}
          />

          {/* Evolución y patrimonio */}

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">

            <RdvUrbOperatingChart
              monthly={summary.monthly}
            />

            <RdvUrbPropertyChart
              patrimonial={summary.patrimonial}
              distribution={summary.property_distribution}
            />

          </div>

          {/* Resultados y gastos */}

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">

           <RdvUrbBusinessResults
            businesses={summary.businesses}
            businessCount={summary.patrimonial.businesses.count}
            />

            <RdvUrbExpenseChart
              categories={summary.expense_categories}
            />

          </div>

          {/* Movimientos y alertas */}

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">

            <RdvUrbRecentMovements
              movements={summary.recent_movements}
            />

            <RdvUrbDashboardAlerts
              alerts={summary.alerts}
            />

          </div>

          {/* Nota informativa */}

          <footer className="border-t border-border pt-3 text-xs text-text-muted">

            Los indicadores operativos corresponden a los
            movimientos registrados en el periodo seleccionado.
            Los indicadores patrimoniales representan los activos
            actuales y sus valores de adquisición registrados.

          </footer>

        </>

      )}

    </div>
  );
}
