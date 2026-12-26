import { useEffect, useRef, useState } from "react";
import { EllipsisVertical, Power, Trash2 } from "lucide-react";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import RdvUrbCompanyDeletionDialog from "./RdvUrbCompanyDeletionDialog.jsx";
import RdvUrbConfirmDialog from "../../../shared/components/workspace/RdvUrbConfirmDialog.jsx";

export default function RdvUrbCompanyActionsMenu({ company, disabled, onAction }) {
  const menu = useRef(null);
  const trigger = useRef(null);
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inactive = company.is_active === false;
  const deleting = action === "delete";
  const label = inactive ? "Reactivar" : "Desactivar";

  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!menu.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function choose(next) {
    trigger.current.focus();
    setOpen(false);
    setError("");
    setAction(next);
  }

  async function confirm(payload) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onAction(company, action, payload);
      setAction(null);
    } catch (err) {
      setError(rdvUrbApiError(err));
    } finally {
      setBusy(false);
    }
  }

  return <div className="relative" ref={menu}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (open && event.key === "Escape") {
        setOpen(false);
        trigger.current.focus();
      }
    }}>
    <button type="button" ref={trigger} aria-label={`Acciones de ${company.name}`} aria-expanded={open}
      className="flex size-8 items-center justify-center rounded-lg bg-sidebar text-text-inverse hover:bg-primary"
      disabled={disabled} onClick={() => setOpen(!open)}>
      <EllipsisVertical size={19}/>
    </button>
    {open && <div className="absolute right-0 z-10 mt-1 w-56 max-w-[75vw] rounded-lg bg-sidebar p-1 text-text-inverse shadow-sm">
      <button type="button" className="flex w-full items-center gap-2 rounded-md p-2 hover:bg-primary focus-visible:bg-primary"
        onClick={() => choose(inactive ? "reactivate" : "deactivate")}>
        <Power size={16} className={inactive ? "text-action-reactivate" : "text-action-deactivate"}/>{label}
      </button>
      <hr className="mx-1 my-1 border-action-divider"/>
      <button type="button" disabled={!inactive} aria-label="Eliminar empresa"
        aria-describedby={inactive ? undefined : `delete-hint-${company.id}`}
        className="flex w-full items-center gap-2 rounded-md p-2 text-action-delete enabled:hover:bg-primary enabled:focus-visible:bg-primary disabled:cursor-not-allowed disabled:text-action-disabled"
        onClick={() => choose("delete")}>
        <Trash2 size={16}/>Eliminar empresa
      </button>
      {!inactive && <p id={`delete-hint-${company.id}`} className="px-2 pt-1 pb-2 text-xs text-action-disabled">Primero desactive la empresa.</p>}
    </div>}
    {deleting ? <RdvUrbCompanyDeletionDialog company={company} busy={busy} error={error}
      onCancel={() => setAction(null)} onConfirm={confirm}/> : action && <RdvUrbConfirmDialog
      message={`¿${label} la empresa «${company.name}»? ${inactive ? "Volverá a estar disponible para ingresar." : "Se conservará toda su información."}`}
      confirmLabel={label} confirmVariant={inactive ? "primary" : "danger"}
      busy={busy} onCancel={() => setAction(null)} onConfirm={() => confirm()}>
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
    </RdvUrbConfirmDialog>}
  </div>;
}
