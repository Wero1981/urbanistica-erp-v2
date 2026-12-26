import RdvMaskedInput from "../../../../../shared/components/ui/RdvMaskedInput.jsx";
import { Fragment, useEffect, useRef, useState } from "react";
import useRdvCaptureShortcuts from "../../../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import RdvUrbButton from "../../../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbEditableTable from "../../../../../shared/components/workspace/RdvUrbEditableTable.jsx";
import RdvUrbEditableRow from "../../../../../shared/components/workspace/RdvUrbEditableRow.jsx";
import RdvUrbExpandableDetails from "../../../../../shared/components/workspace/RdvUrbExpandableDetails.jsx";
import RdvUrbRowActions from "../../../../../shared/components/workspace/RdvUrbRowActions.jsx";
import RdvUrbFormGrid from "../../../../../shared/components/workspace/RdvUrbFormGrid.jsx";
import RdvUrbConfirmDialog from "../../../../../shared/components/workspace/RdvUrbConfirmDialog.jsx";
import useRdvUrbBankAccounts from "../../../hooks/useRdvUrbBankAccounts.js";
import "./rdv-urb-bank-accounts.css";

const rdvUrbMaskBankNumber = value => value ? "•••• " + String(value).slice(-4) : "—";

export default function RdvUrbCompanyBankAccountsForm({companyId, readOnly, active, onEditing, onDirty, onBusy}) {
  const bank = useRdvUrbBankAccounts(companyId, readOnly, onDirty);
  const {records, form, saving, showForm, editingId, canWrite, canDelete} = bank;
  const [expanded, setExpanded] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const ref = useRef(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => { onBusy(saving || deleting !== null); }, [onBusy, saving, deleting]);
  function start(record) {
    setExpanded("draft");
    if (record) bank.edit(record);
    else bank.create();
  }
  useEffect(() => {
    onEditing(showForm);
    if (showForm) ref.current?.querySelector('input[name="bank_name"]')?.focus();
  }, [showForm, onEditing]);
  useRdvCaptureShortcuts({
    scope: "company.accounts", busy: !active || saving || readOnly || deleting !== null,
    onNew: focused && canWrite && !showForm ? () => start() : undefined,
    onSave: showForm ? () => ref.current?.requestSubmit() : undefined,
    onCancel: showForm ? bank.reset : undefined,
  });

  function input(name, label, props) {
    return <RdvMaskedInput compact className="w-full min-w-0" aria-label={label} name={name} autoComplete="off"
      value={form[name]} onChange={bank.change} disabled={saving} {...props}/>;
  }
  function toggle(id) {
    return <RdvUrbExpandableDetails expanded={expanded === id}
      onToggle={() => setExpanded(expanded === id ? null : id)}/>;
  }
  const editor = showForm && <>
    <RdvUrbEditableRow onCancel={bank.reset}>
      <td data-label="Banco">{input("bank_name","Banco",{required:true,maxLength:150})}</td>
      <td data-label="Titular">{input("account_holder","Titular",{required:true,maxLength:200})}</td>
      <td data-label="Cuenta">{input("account_number","Cuenta",{required:true,inputMode:"numeric",pattern:"[0-9]+",maxLength:30})}</td>
      <td data-label="Moneda">{input("currency","Moneda",{required:true,pattern:"[A-Z]{3}",maxLength:3})}</td>
      <td>{toggle("draft")}</td>
    </RdvUrbEditableRow>
    <tr hidden={expanded !== "draft"}><td colSpan={6}>
      <RdvUrbFormGrid className="py-2" minWidth="12rem">
        <label>Identificador{input("alias","Identificador",{maxLength:100})}</label>
        <label>CLABE{input("clabe","CLABE",{inputMode:"numeric",pattern:"[0-9]{18}",maxLength:18,placeholder:"18 dígitos"})}</label>
        <div>
          <label>Tarjeta opcional{input("card_number","Tarjeta",{type:"password",inputMode:"numeric",
            pattern:"[0-9]{13,19}",maxLength:19,disabled:saving || bank.clearCard})}</label>
          <p>Solo se conservan los últimos cuatro dígitos.</p>
          {bank.cardLastFour && <label><input type="checkbox" checked={bank.clearCard}
            onChange={event => bank.toggleCard(event.target.checked)}/> Eliminar referencia {rdvUrbMaskBankNumber(bank.cardLastFour)}</label>}
        </div>
        <label>Observaciones<textarea className="block w-full border border-border" rows={2}
          name="notes" value={form.notes} onChange={bank.change}/></label>
      </RdvUrbFormGrid>
    </td></tr>
  </>;
  return <div className="flex flex-col" data-section="cuentas-bancarias" tabIndex={-1} role="group" aria-label="Cuentas bancarias"
    onFocus={() => setFocused(true)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="flex flex-wrap items-center gap-2 p-2">
      {canWrite && <RdvUrbButton onClick={()=>start()} disabled={saving || showForm}>Agregar cuenta · Alt+N</RdvUrbButton>}
      {bank.loading && <span role="status">Cargando cuentas…</span>}
      {bank.error && <span role="alert" className="text-danger">{bank.error}</span>}
      {bank.success && <span role="status">{bank.success}</span>}
    </div>
    <form ref={ref} className="flex min-h-0 flex-1 flex-col" onSubmit={event=>{
      event.preventDefault();
      if (showForm) void bank.save();
    }} onInvalidCapture={event=>{
      if (event.target.closest("tr[hidden]")) {
        event.preventDefault();
        setExpanded("draft");
        const field = event.target;
        requestAnimationFrame(()=>field.reportValidity());
      }
    }}>
      <fieldset disabled={saving} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <RdvUrbEditableTable label="Cuentas bancarias" className="rdv-urb-accounts"
          headers={["Banco","Titular","Cuenta","Moneda","Detalles","Acciones"]}>
          {editingId === null && editor}
          {records.map(row => <Fragment key={row.id}>
            {row.id === editingId ? editor : <>
              <tr>
                <td data-label="Banco">{row.bank_name}<div>{row.alias}</div></td>
                <td data-label="Titular">{row.account_holder}</td>
                <td data-label="Cuenta">{rdvUrbMaskBankNumber(row.account_number)}</td>
                <td data-label="Moneda">{row.currency}</td>
                <td>{toggle(row.id)}</td>
                <td><RdvUrbRowActions disabled={saving || showForm}
                  onEdit={canWrite ? ()=>start(row) : undefined}
                  onDelete={canDelete ? ()=>setDeleting(row.id) : undefined}/></td>
              </tr>
              {expanded === row.id && <tr><td colSpan={6}>
                <RdvUrbFormGrid className="py-2">
                  <span>CLABE {rdvUrbMaskBankNumber(row.clabe)}</span>
                  <span>Tarjeta {rdvUrbMaskBankNumber(row.card_last_four)}</span>
                  <span>Observaciones {row.notes || "—"}</span>
                </RdvUrbFormGrid>
              </td></tr>}
            </>}
          </Fragment>)}
          {!records.length && !bank.loading && !showForm && <tr><td colSpan={6}>Sin cuentas registradas</td></tr>}
        </RdvUrbEditableTable>
      </fieldset>
    </form>
    {deleting !== null && <RdvUrbConfirmDialog message="¿Desea dar de baja esta cuenta bancaria?"
      onCancel={()=>setDeleting(null)} onConfirm={()=>{setDeleting(null); void bank.remove(deleting);}}/>}
  </div>;
}
