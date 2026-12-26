import { ChartColumn } from "lucide-react";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import { useCallback, useState } from "react";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";

import RdvUrbBusinessCapture from "./RdvUrbBusinessCapture.jsx";
import RdvUrbBusinessField from "./RdvUrbBusinessField.jsx";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";

export default function RdvUrbBusinessFinance({
  companyId, businessId, canWrite, mode, onModeChange, filters, onFilter, onDistribute, onSaved,
}) {
  const [draft, setDraft] = useState(filters);
  const [values, setValues] = useState({});
  const mutation = useRdvUrbBusinessMutation();
  const query = useRdvUrbBusinessQuery(useCallback(async () => {
    const [totals, periods] = await Promise.all([
      service.financialSummary(companyId,businessId,filters),
      service.periodCloses(companyId,businessId),
    ]);
    return {totals,periods};
  },[companyId,businessId,filters]));
  const {totals,periods=[]}=query.data??{};
  const busy=mutation.busy;
  function submit(){
    return mutation.run(()=>service.closePeriod(companyId,businessId,values),onSaved);
  }
  const field={values,onChange:setValues,disabled:busy};
  return (<section className="space-y-3">
    <div className="flex items-center gap-3">
      <RdvSectionHeading icon={ChartColumn}>Resultados del periodo</RdvSectionHeading>
      {canWrite && !mode && <>
        <RdvButton onClick={()=>{setValues({period_start:filters.from,period_end:filters.to});onModeChange("period");}}>Cerrar periodo</RdvButton>
        {filters.from && filters.to && Number(totals?.net)>0 && <RdvButton onClick={onDistribute}>Repartir utilidad del periodo</RdvButton>}
      </>}
    </div>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        onFilter(Object.fromEntries(Object.entries(draft).filter(([, value]) => value)));
      }}>
        <RdvUrbBusinessField name="from" label="Desde" type="date" values={draft} onChange={setDraft} />
        <RdvUrbBusinessField name="to" label="Hasta" type="date" min={draft.from} values={draft} onChange={setDraft} />
        <RdvButton type="submit" variant="secondary">Filtrar</RdvButton>
        <RdvButton type="button" variant="ghost" onClick={() => { setDraft({}); onFilter({}); }}>Limpiar filtros</RdvButton>
      </form>

      {query.loading && <p role="status">Cargando información financiera…</p>}
      {query.error && <p role="alert">{query.error} <RdvButton onClick={query.reload}>Reintentar</RdvButton></p>}
      {totals && (
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {Object.entries({
            income: "Ingresos", expenses: "Gastos", net: "Utilidad neta",
            distributed: "Repartido", paid: "Pagado a socios", pending: "Pendiente a socios",
          }).map(([key, label]) => (
            <div key={key} className="rounded-xl border border-border px-3 py-2">
              <dt className="text-sm text-slate-600">{label}</dt><dd className="font-semibold">${totals[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {totals && (filters.from || filters.to) && (
        <p className="text-sm text-slate-600">Los saldos de socios se agrupan por la fecha final del reparto.</p>
      )}
      {!mode && mutation.error && <p role="alert" className="text-red-700">{mutation.error}</p>}

      {canWrite && mode && (
        <RdvUrbBusinessCapture
          title="Cerrar periodo financiero"
          busy={busy}
          error={mutation.error}
          onSubmit={submit}
          onCancel={() => onModeChange(null)}
        >
          {mode === "period" && (
            <>
              <p>El cierre impide registrar o cancelar movimientos dentro de estas fechas.</p>
              <div className="grid gap-3 md:grid-cols-2">
                <RdvUrbBusinessField name="period_start" label="Inicio" type="date" required {...field} />
                <RdvUrbBusinessField name="period_end" label="Fin" type="date" min={values.period_start} required {...field} />
              </div>
            </>
          )}
        </RdvUrbBusinessCapture>
      )}

      <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer font-medium">Periodos cerrados</summary>
        <RdvDataTable data={periods} emptyTitle="Sin periodos cerrados" columns={[
          { key: "period_start", header: "Inicio" },
          { key: "period_end", header: "Fin" },
          { key: "closed_at", header: "Fecha de cierre", render: (row) => new Date(row.closed_at).toLocaleDateString("es-MX") },
        ]} />
      </details>
    </section>
  );
}
