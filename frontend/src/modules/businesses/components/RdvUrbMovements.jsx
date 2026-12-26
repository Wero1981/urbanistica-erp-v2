import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import { Fragment, useCallback, useState, useLayoutEffect, useRef } from "react";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import { rdvUrbMoney, rdvUrbDisplayDate } from "../utils/rdvUrbSheet.js";
import RdvUrbEditableTable from "../../../shared/components/workspace/RdvUrbEditableTable.jsx";
import RdvUrbEditableRow from "../../../shared/components/workspace/RdvUrbEditableRow.jsx";
import RdvUrbCombobox from "../../../shared/components/workspace/RdvUrbCombobox.jsx";
import RdvUrbDateInput from "../../../shared/components/workspace/RdvUrbDateInput.jsx";
import RdvUrbCurrencyInput from "../../../shared/components/workspace/RdvUrbCurrencyInput.jsx";
import RdvUrbMovementDetails, { RdvUrbMovementToggle } from "./RdvUrbMovementDetails.jsx";
import RdvUrbIconButton from "../../../shared/components/workspace/RdvUrbIconButton.jsx";
import RdvUrbMonthGroup from "./RdvUrbMonthGroup.jsx";
import { rdvUrbGroupMovements, rdvUrbFormatCents } from "../utils/rdvUrbGroupMovements.js";
import { Pencil, Ban, Lock, TrendingUp, TrendingDown } from "lucide-react";
function rdvUrbCorrection(row) {
    const { date, category, description, amount, reference, payment_method, property, recurring } = row;
    return { date, category, description, amount, reference, payment_method, property, recurring, source: row.id };
}
export default function RdvUrbMovements({ catalog, setCatalog, onCancelled, companyId, id, canWrite, kind, properties, periods, distributions, draft, setDraft, edit, create, cancel, mutation, saved, formRef, download, filters, setFilters, revision, movements, lastSaved, }) {
    const [expanded, setExpanded] = useState(null);
    const [expandedMonths, setExpandedMonths] = useState({});
    const [expandedDraft, setExpandedDraft] = useState(null);
    const detailsOpen = expandedDraft === revision;
    const pendingFocus = useRef(null);
    useLayoutEffect(() => {
        if (!detailsOpen || mutation.busy || !pendingFocus.current)
            return;
        formRef.current?.querySelector(pendingFocus.current)?.focus();
        pendingFocus.current = null;
    }, [detailsOpen, mutation.busy, formRef]);
    function focusDetail(errors) {
        const name = ["payment_method", "reference", "property", "recurring", "receipt", "file"].find(key => errors?.[key]);
        if (!name)
            return;
        pendingFocus.current = name === "receipt" || name === "file" ? "[data-receipt] button" : '[name="' + name + '"]';
        setExpandedDraft(revision);
    }
    const query = useRdvUrbBusinessQuery(useCallback(() => service.financialCategories(companyId, id), [companyId, id]));
    const categories = (query.data ?? []).filter(item => item.kind === kind);
    const allRows = (movements.data ?? []).filter(item => item.kind === kind);
    function matchesFilters(row) {
        if (filters.from && row.date < filters.from)
            return false;
        if (filters.to && row.date > filters.to)
            return false;
        if (filters.receipt === "with")
            return Boolean(row.receipt_name);
        if (filters.receipt === "without")
            return !row.receipt_name;
        return true;
    }
    const rows = allRows.filter(matchesFilters);
    // Los subtotales consideran únicamente los movimientos vigentes y filtrados.
    const groups = rdvUrbGroupMovements(rows);
    const total = groups.reduce((sum, group) => sum + group.total, 0n);
    const scope = `${companyId}:${id}:${kind}`;
    function isMonthExpanded(month) {
        if (draft?.source && allRows.some(row => row.id === draft.source && row.date.slice(0, 7) === month)) {
            return true;
        }
        return expandedMonths[`${scope}:${month}`] ?? (month === groups[0]?.month);
    }
    function toggleMonth(month) {
        const next = !isMonthExpanded(month);
        setExpandedMonths(previous => ({ ...previous, [`${scope}:${month}`]: next }));
    }
    function movementSaved(row, cancelled) {
        setExpandedMonths(previous => ({ ...previous, [`${scope}:${row.date.slice(0, 7)}`]: true }));
        if (!matchesFilters(row))
            setFilters({});
        setCatalog(false);
        setExpandedDraft(null);
        saved(row, cancelled);
    }
    const categoryMode = draft?.kind === kind;
    const showCatalog = draft ? categoryMode : catalog;
    const income = kind === "income";
    const label = income ? "Ingresos" : "Gastos";
    const locked = Boolean(draft || mutation.busy);
    // La agrupación visual no cambia las restricciones financieras.
    function protection(date) {
        const includes = item => item.period_start <= date && date <= item.period_end;
        if (periods.some(includes))
            return "Periodo cerrado";
        if (distributions.some(includes))
            return "Periodo con reparto";
        return "";
    }
    const original = allRows.find(row => row.id === draft?.source);
    const correcting = original?.status === "posted";
    const invalidProperty = draft?.property && !properties.some(property => String(property) === String(draft.property));
    function correct(row) {
        setExpanded(null);
        setExpandedDraft(revision);
        edit(rdvUrbCorrection(row));
    }
    const change = key => value => setDraft({ ...draft, [key]: value });
    // Se conserva el flujo de corrección: cancelar y registrar un nuevo movimiento.
    function submit(event) {
        event.preventDefault();
        if (!draft || !canWrite)
            return;
        if (categoryMode) {
            const { name, is_active } = draft;
            mutation.run(() => draft.id ?
                service.updateFinancialCategory(companyId, id, draft.id, { name, is_active }) :
                service.createFinancialCategory(companyId, id, { name, is_active, kind }), () => {
                cancel();
                query.reload();
                movements.refresh();
            });
            return;
        }
        if (invalidProperty || protection(draft.date) || !categories.some(item => item.is_active && item.id === draft.category))
            return;
        const payload = { ...draft };
        delete payload.source;
        if (correcting && !window.confirm(`¿Cancelar el movimiento #${original.id} y registrar la corrección? Son dos operaciones. Si falla el alta, el original seguirá cancelado y podrá reintentar la corrección.`))
            return;
        let cancelled;
        mutation.run(async () => {
            if (correcting) {
                cancelled = await service.cancelMovement(companyId, id, original.id);
            }
            return service.createMovement(companyId, id, payload);
        }, row => movementSaved(row, cancelled), errors => {
            if (cancelled) {
                movements.refresh(current => current.map(row => row.id === cancelled.id ? cancelled : row));
                onCancelled();
            }
            focusDetail(errors);
        });
    }
    function cancelMovement(row) {
        if (window.confirm("¿Cancelar el movimiento #" + row.id + " por " + rdvUrbMoney(row.amount) + "? Se conservará en el historial y podrá registrar una corrección.")) {
            mutation.run(() => service.cancelMovement(companyId, id, row.id), movementSaved);
        }
    }
    const editor = draft && !categoryMode && <Fragment key={revision}>
            <RdvUrbEditableRow onCancel={cancel}>
              <td data-label="Fecha"><RdvUrbDateInput label="Fecha" required value={draft.date} onChange={change("date")}/></td>
              <td data-label="Categoría"><RdvUrbCombobox label="Categoría" options={categories.filter(item => item.is_active)} value={draft.category} onChange={change("category")}/></td>
              <td data-label="Concepto"><input aria-label="Concepto" value={draft.description ?? ""} onChange={e => change("description")(e.target.value)}/></td>
              <td data-label="Importe"><RdvUrbCurrencyInput value={draft.amount ?? ""} onChange={e => change("amount")(e.target.value)}/></td>
              <td><RdvUrbMovementToggle row={draft} expanded={detailsOpen} onToggle={() => setExpandedDraft(detailsOpen ? null : revision)}/></td>
            </RdvUrbEditableRow>
            {detailsOpen && <RdvUrbMovementDetails row={draft} change={change} properties={properties}/>}
          </Fragment>;
    return <>
    <div className="flex flex-wrap items-center gap-3 px-3 py-1.5">
      <RdvSectionHeading icon={income ? TrendingUp : TrendingDown} shortcut={income ? "Alt+3" : "Alt+4"}>{label}</RdvSectionHeading>
      {!showCatalog && movements.data && <span className="text-slate-600">
        {rows.length === allRows.length ? rows.length : rows.length + " de " + allRows.length} registros
      </span>}
      {!showCatalog && <form key={JSON.stringify(filters)} onSubmit={event => {
                event.preventDefault();
                const { from, to } = event.currentTarget.elements;
                if (from.value && to.value && to.value < from.value) {
                    to.setCustomValidity("La fecha final debe ser igual o posterior a la inicial.");
                    to.reportValidity();
                    to.setCustomValidity("");
                    return;
                }
                setFilters(Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value)));
            }}>
        <fieldset disabled={locked} className="flex flex-wrap items-center gap-2">
          <label>Desde <input aria-label="Desde" type="date" name="from" defaultValue={filters.from}/></label>
          <label>Hasta <input aria-label="Hasta" type="date" name="to" defaultValue={filters.to}/></label>
          <select name="receipt" aria-label="Comprobantes" defaultValue={filters.receipt}>
            <option value="">Todos</option><option value="with">Con comprobante</option><option value="without">Sin comprobante</option>
          </select>
          <button type="submit">Filtrar</button>
          <button type="reset" onClick={() => setFilters({})}>Limpiar</button>
        </fieldset>
      </form>}
      <button disabled={locked} onClick={() => setCatalog(!catalog)} className="ml-auto text-blue-700">{showCatalog ? "Movimientos" : "Categorías"}</button>
      {canWrite && <button disabled={locked} className="bg-blue-700 text-white" onClick={() => {
                if (showCatalog)
                    edit({ kind, is_active: true });
                else
                    create(kind);
            }}>{showCatalog ? "＋ Nueva categoría · Alt+N" : income ? "＋ Nuevo ingreso · Alt+N / Alt+I" : "＋ Nuevo gasto · Alt+N / Alt+G"}</button>}
    </div>
    {!showCatalog && movements.loading && <p role="status">{movements.data ? "Actualizando movimientos…" : "Cargando movimientos…"}</p>}
    {!showCatalog && movements.error && <button onClick={() => movements.refresh()}>{movements.error} · Reintentar</button>}
    {query.loading && showCatalog && <p role="status">Cargando categorías…</p>}
    {query.error && <button onClick={query.reload}>{query.error} · Reintentar</button>}
    {draft && !categoryMode && <div className="px-3 py-1 text-amber-800">
      {draft.source && <p>{correcting ? "Al guardar se cancelará el movimiento y se registrará la corrección de" : "Nueva corrección del movimiento cancelado"} #{draft.source}. Vuelva a adjuntar el comprobante si corresponde.</p>}
      {invalidProperty && <p role="alert">El inmueble ya no está vinculado. Seleccione otro o quite el vínculo en Detalles.</p>}
      {protection(draft.date) && <p role="alert">{protection(draft.date)}. Elija otra fecha.</p>}
      {draft.category && !categories.some(item => item.is_active && item.id === draft.category) && <p role="alert">Seleccione una categoría activa.</p>}
      {query.data && !categories.some(item => item.is_active) && <p>Sin categorías activas. Cancele la fila y abra Categorías para habilitar una.</p>}
    </div>}
    <form ref={formRef} onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <fieldset disabled={mutation.busy} className="flex min-h-0 min-w-0 flex-1 flex-col">
        {showCatalog ? <RdvUrbEditableTable label={"Categorías de " + label} headers={["Categoría", "Estado", "Acciones"]}>
          {categoryMode && <RdvUrbEditableRow key={revision} onCancel={cancel}>
            <td><input aria-label="Nombre" required maxLength={120} value={draft.name ?? ""} onChange={e => change("name")(e.target.value)}/></td>
            <td><label><input type="checkbox" checked={draft.is_active} onChange={e => change("is_active")(e.target.checked)}/> Activa</label></td>
          </RdvUrbEditableRow>}
          {categories.filter(item => item.id !== draft?.id).map(item => <tr key={item.id}>
            <td>{item.name}</td><td>{item.is_active ? "Activa" : "Inactiva"}</td>
            <td>{canWrite && <button type="button" disabled={locked} onClick={() => edit(item)}>Editar</button>}</td>
          </tr>)}
        </RdvUrbEditableTable> : <RdvUrbEditableTable label={label} className="rdv-urb-movements" headers={["Fecha", "Categoría", "Concepto", "Importe", "Detalles", "Acciones"]}>
          {!draft?.source && editor}
          {groups.map(group => (<Fragment key={group.month}>
              <RdvUrbMonthGroup group={group} expanded={isMonthExpanded(group.month)} disabled={locked} onToggle={() => toggleMonth(group.month)}/>
              {isMonthExpanded(group.month) && group.rows.map(row => <Fragment key={row.id}>
            <tr data-saved={row.id === lastSaved} className={row.status === "posted" ? "" : "text-slate-500 line-through"}>
              <td data-label="Fecha">{rdvUrbDisplayDate(row.date)}</td>
              <td data-label="Categoría">{row.category_name}</td>
              <td data-label="Concepto"><div className="truncate" title={row.description}>{row.description}</div></td>
              <td data-label="Importe" className="text-right">{rdvUrbMoney(row.amount)}</td>
              <td><RdvUrbMovementToggle row={row} expanded={expanded === row.id} onToggle={() => setExpanded(expanded === row.id ? null : row.id)}/></td>
              <td data-label="Acciones">
                <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                  {protection(row.date) ? (<span className="inline-flex items-center justify-center text-slate-400" title={protection(row.date)} aria-label={protection(row.date)}>
                      <Lock size={16}/>
                    </span>) : (canWrite && (<>
                        <RdvUrbIconButton label={row.status === "posted"
                            ? "Editar movimiento"
                            : "Registrar corrección"} icon={Pencil} disabled={locked} onClick={() => correct(row)}/>

                        {row.status === "posted" && (<RdvUrbIconButton label="Cancelar movimiento" icon={Ban} disabled={locked} onClick={() => cancelMovement(row)}/>)}
                      </>))}
                </div>
              </td>
            </tr>
            {expanded === row.id && <RdvUrbMovementDetails row={row} busy={download.busy} onDownload={() => download.run(() => service.download(companyId, id, "movements/" + row.id + "/receipt/", row.receipt_name))}/>}
            {draft?.source === row.id && editor}
          </Fragment>)}
            </Fragment>))}
          {groups.length > 0 && (<tr className="bg-slate-200 font-semibold text-slate-800">
              <td colSpan={3}>TOTAL DE {label.toUpperCase()}{rows.length !== allRows.length ? " (FILTRADO)" : ""}</td>
              <td className="text-right">{rdvUrbFormatCents(total)}</td>
              <td colSpan={2}></td>
            </tr>)}
          {movements.data && !rows.length && !draft && <tr><td colSpan={6}>
            {allRows.length ? "Sin coincidencias. Limpie los filtros para ver todos los registros." : "Sin movimientos"}
          </td></tr>}
        </RdvUrbEditableTable>}
      </fieldset>
    </form>
  </>;
}
