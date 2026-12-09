import { useCallback, useState } from "react";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import RdvFormField from "../../../shared/components/ui/RdvFormField.jsx";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvUrbBusinessAttachment from "./RdvUrbBusinessAttachment.jsx";
import RdvUrbBusinessCapture from "./RdvUrbBusinessCapture.jsx";
import RdvUrbBusinessField from "./RdvUrbBusinessField.jsx";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";

const RDV_URB_FINANCIAL_KINDS = { income: "Ingreso", expense: "Gasto" };
const RDV_URB_PAYMENT_METHODS = {
  transfer: "Transferencia", cash: "Efectivo", card: "Tarjeta", check: "Cheque", other: "Otro",
};

function RdvUrbFinanceSelect({ name, label, values, onChange, options, ...props }) {
  return (
    <RdvFormField id={name} label={label} required={props.required}>
      <select
        id={name}
        className="w-full rounded-xl border border-border px-3 py-2"
        value={values[name] ?? ""}
        onChange={(event) => onChange({ ...values, [name]: event.target.value })}
        {...props}
      >
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </RdvFormField>
  );
}

export default function RdvUrbBusinessFinance({
  companyId, businessId, properties, canWrite, mode, onModeChange, filters, onFilter, onDistribute,
}) {
  const [draft, setDraft] = useState(filters);
  const [values, setValues] = useState({});
  const mutation = useRdvUrbBusinessMutation();
  const query = useRdvUrbBusinessQuery(useCallback(async () => {
    const { from, to } = filters;
    const [movements, categories, totals, periods] = await Promise.all([
      service.movements(companyId, businessId, filters),
      service.financialCategories(companyId, businessId),
      service.financialSummary(companyId, businessId, { from, to }),
      service.periodCloses(companyId, businessId),
    ]);
    return { movements, categories, totals, periods };
  }, [companyId, businessId, filters]));
  const { movements = [], categories = [], totals, periods = [] } = query.data ?? {};
  const busy = mutation.busy;

  function open(next, initialValues) {
    setValues(initialValues);
    onModeChange(next);
  }

  function done() {
    onModeChange(null);
    query.reload();
  }

  function submit() {
    if (mode === "movement") {
      return mutation.run(() => service.createMovement(companyId, businessId, values), done);
    }
    if (mode === "period") {
      return mutation.run(() => service.closePeriod(companyId, businessId, values), done);
    }
    if (values.id) {
      return mutation.run(() => service.updateFinancialCategory(
        companyId, businessId, values.id, { name: values.name, is_active: values.is_active },
      ), done);
    }
    return mutation.run(() => service.createFinancialCategory(companyId, businessId, values), done);
  }

  const field = { values, onChange: setValues, disabled: busy };
  const isClosed = (date) => periods.some((period) => date >= period.period_start && date <= period.period_end);

  return (
    <section id="business-finance" tabIndex={-1} className="space-y-4 rounded-2xl border border-border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Ingresos y gastos · Alt+4</h2>
        {canWrite && !mode && (
          <div className="flex flex-wrap gap-2">
            <RdvButton disabled={!categories.some((item) => item.is_active)} onClick={() => open("movement", { payment_method: "transfer" })}>
              Registrar movimiento
            </RdvButton>
            <RdvButton variant="secondary" onClick={() => open("category", { kind: "income", is_active: true })}>
              Nueva categoría
            </RdvButton>
            <RdvButton variant="secondary" onClick={() => open("period", { period_start: filters.from, period_end: filters.to })}>
              Cerrar periodo
            </RdvButton>
            {filters.from && filters.to && Number(totals?.net) > 0 && (
              <RdvButton variant="secondary" onClick={onDistribute}>Repartir utilidad del periodo</RdvButton>
            )}
          </div>
        )}
      </div>

      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        onFilter(Object.fromEntries(Object.entries(draft).filter(([, value]) => value)));
      }}>
        <RdvUrbBusinessField name="from" label="Desde" type="date" values={draft} onChange={setDraft} />
        <RdvUrbBusinessField name="to" label="Hasta" type="date" min={draft.from} values={draft} onChange={setDraft} />
        <RdvUrbFinanceSelect name="receipt" label="Comprobantes" values={draft} onChange={setDraft}
          options={[["", "Todos"], ["with", "Con comprobante"], ["without", "Sin comprobante"]]} />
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
          title={{ movement: "Registrar movimiento", category: "Guardar categoría", period: "Cerrar periodo financiero" }[mode]}
          busy={busy}
          error={mutation.error}
          onSubmit={submit}
          onCancel={() => onModeChange(null)}
        >
          {mode === "movement" && (
            <>
              <div className="grid gap-3 md:grid-cols-4">
                <RdvUrbFinanceSelect name="category" label="Categoría" required {...field}
                  options={[["", "Seleccione"], ...categories.filter((item) => item.is_active).map((item) => [item.id, `${item.name} · ${RDV_URB_FINANCIAL_KINDS[item.kind]}`])]} />
                <RdvUrbBusinessField name="date" label="Fecha" type="date" required {...field} />
                <RdvUrbBusinessField name="amount" label="Importe" type="number" min="0.01" max="99999999999999.99" step="0.01" required {...field} />
                <RdvUrbFinanceSelect name="payment_method" label="Método de pago" required {...field} options={Object.entries(RDV_URB_PAYMENT_METHODS)} />
                <RdvUrbBusinessField name="description" label="Descripción" {...field} />
                <RdvUrbBusinessField name="reference" label="Referencia" maxLength={200} {...field} />
                <RdvUrbFinanceSelect name="property" label="Inmueble asociado" {...field}
                  options={[["", "Sin inmueble"], ...properties.map((id) => [id, `Inmueble #${id}`])]} />
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(values.recurring)} disabled={busy}
                    onChange={(event) => setValues({ ...values, recurring: event.target.checked })} />
                  Recurrente
                </label>
              </div>
              <RdvUrbBusinessAttachment label="Adjuntar comprobante" file={values.receipt} disabled={busy}
                onChange={(receipt) => setValues({ ...values, receipt })} />
            </>
          )}
          {mode === "category" && (
            <div className="grid gap-3 md:grid-cols-3">
              <RdvUrbBusinessField name="name" label="Nombre" maxLength={120} required {...field} />
              <RdvUrbFinanceSelect name="kind" label="Tipo" {...field} disabled={busy || Boolean(values.id)}
                options={Object.entries(RDV_URB_FINANCIAL_KINDS)} />
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={values.is_active} disabled={busy}
                  onChange={(event) => setValues({ ...values, is_active: event.target.checked })} />
                Activa
              </label>
            </div>
          )}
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

      <RdvDataTable caption="Movimientos económicos" data={movements} emptyTitle="Sin movimientos" columns={[
        { key: "date", header: "Fecha" },
        { key: "kind", header: "Tipo", render: (row) => RDV_URB_FINANCIAL_KINDS[row.kind] },
        { key: "category_name", header: "Categoría" },
        { key: "amount", header: "Importe" },
        { key: "description", header: "Descripción" },
        { key: "reference", header: "Referencia" },
        { key: "payment_method", header: "Método", render: (row) => RDV_URB_PAYMENT_METHODS[row.payment_method] },
        { key: "property", header: "Inmueble", render: (row) => row.property ? `#${row.property}` : "—" },
        { key: "recurring", header: "Recurrente", render: (row) => row.recurring ? "Sí" : "—" },
        { key: "status", header: "Estado", render: (row) => row.status === "posted" ? "Registrado" : "Cancelado" },
        { key: "receipt", header: "Comprobante", render: (row) => row.receipt_name ? (
          <RdvButton variant="ghost" disabled={busy} onClick={() => mutation.run(() => service.download(
            companyId, businessId, `movements/${row.id}/receipt/`, row.receipt_name,
          ))}>Descargar</RdvButton>
        ) : "—" },
        ...(canWrite ? [{ key: "actions", header: "Acciones", render: (row) => {
          if (row.status !== "posted") return "—";
          if (isClosed(row.date)) return "Periodo cerrado";
          return <RdvButton variant="ghost" disabled={busy || Boolean(mode)} onClick={() => {
            if (window.confirm("¿Cancelar este movimiento?")) {
              mutation.run(() => service.cancelMovement(companyId, businessId, row.id), query.reload);
            }
          }}>Cancelar</RdvButton>;
        } }] : []),
      ]} />

      <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer font-medium">Categorías financieras</summary>
        <RdvDataTable data={categories} emptyTitle="Sin categorías" columns={[
          { key: "name", header: "Nombre" },
          { key: "kind", header: "Tipo", render: (row) => RDV_URB_FINANCIAL_KINDS[row.kind] },
          { key: "is_active", header: "Estado", render: (row) => row.is_active ? "Activa" : "Inactiva" },
          ...(canWrite ? [{ key: "actions", header: "Acciones", render: (row) => (
            <RdvButton variant="ghost" disabled={busy || Boolean(mode)} onClick={() => open("category", row)}>Editar</RdvButton>
          ) }] : []),
        ]} />
      </details>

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
