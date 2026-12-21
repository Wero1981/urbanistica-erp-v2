import { useState } from "react";

import {
  CalendarDays,
  RefreshCw,
} from "lucide-react";

import {
  RDV_URB_DASHBOARD_PERIODS,
  rdvUrbGetDashboardPeriod,
} from "../utils/rdvUrbDashboardPeriods.js";


const INPUT_CLASS = `
  h-9 rounded-lg border border-border
  bg-surface px-3 text-sm
  focus:outline-none focus:ring-2 focus:ring-blue-500
`;


export default function RdvUrbDashboardFilters({
  period,
  onPeriodChange,
  onRefresh,
  loading,
}) {

  const [selection, setSelection] = useState("current_year");

  const [customPeriod, setCustomPeriod] = useState(period);

  const validPeriod = Boolean(
    customPeriod.startDate
    && customPeriod.endDate
    && customPeriod.startDate <= customPeriod.endDate
  );


  function handleSelection(event) {

    const value = event.target.value;

    setSelection(value);

    if (value === "custom") {
      setCustomPeriod(period);
      return;
    }

    onPeriodChange(
      rdvUrbGetDashboardPeriod(value)
    );
  }


  function updateCustomPeriod(field, value) {

    setCustomPeriod((current) => ({
      ...current,
      [field]: value,
    }));
  }


  return (
    <div className="flex flex-wrap items-center gap-2">

      <CalendarDays
        size={18}
        className="text-text-muted"
      />

      <select
        aria-label="Periodo del dashboard"
        value={selection}
        onChange={handleSelection}
        className={INPUT_CLASS}
      >
        {RDV_URB_DASHBOARD_PERIODS.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>

      {selection === "custom" && (

        <>

          <input
            type="date"
            aria-label="Fecha inicial"
            value={customPeriod.startDate}
            max={customPeriod.endDate}
            onChange={(event) =>
              updateCustomPeriod(
                "startDate",
                event.target.value
              )
            }
            className={INPUT_CLASS}
          />

          <input
            type="date"
            aria-label="Fecha final"
            value={customPeriod.endDate}
            min={customPeriod.startDate}
            onChange={(event) =>
              updateCustomPeriod(
                "endDate",
                event.target.value
              )
            }
            className={INPUT_CLASS}
          />

          <button
            type="button"
            disabled={!validPeriod || loading}
            onClick={() => onPeriodChange(customPeriod)}
            className="
              h-9 rounded-lg bg-blue-600 px-3
              text-sm font-medium text-white
              hover:bg-blue-700 disabled:opacity-50
            "
          >
            Aplicar
          </button>

        </>

      )}

      <button
        type="button"
        title="Actualizar información"
        aria-label="Actualizar información"
        disabled={loading}
        onClick={onRefresh}
        className="
          flex size-9 items-center justify-center
          rounded-lg border border-border bg-surface
          hover:bg-slate-100 disabled:opacity-50
        "
      >
        <RefreshCw
          size={16}
          className={loading ? "animate-spin" : ""}
        />
      </button>

    </div>
  );
}
