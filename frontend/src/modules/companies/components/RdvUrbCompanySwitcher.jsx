import { useContext, useEffect, useRef, useState } from "react";
import { Building2, ChevronDown, Check, LayoutGrid } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { RdvUrbShortcutContext } from "../../../core/navigation/contexts/RdvUrbShortcutContext.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { useRdvUrbCompany } from "../hooks/useRdvUrbCompany.js";
import useRdvUrbCompanies from "../hooks/useRdvUrbCompanies.js";
import RdvUrbCompanySearch from "./RdvUrbCompanySearch.jsx";

export default function RdvUrbCompanySwitcher() {
  const [open, setOpen] = useState(false);
  const { activeCompany } = useRdvUrbCompany();
  const shortcuts = useContext(RdvUrbShortcutContext);
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => shortcuts?.registerShortcut({
    id: "company-switcher", keys: "Alt+E", description: "Cambiar empresa",
    handler: () => trigger.current?.click(),
  }), [shortcuts]);

  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function handleKey(event) {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    const options = [...root.current.querySelectorAll("[data-option]:enabled")];
    if (event.key === "Enter" && event.target.type === "search") {
      event.preventDefault();
      root.current.querySelector("[data-company]:enabled")?.click();
    } else if (options.length && ["ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      const index = options.indexOf(event.target);
      const step = event.key === "ArrowDown" ? 1 : -1;
      options[index < 0 ? (step > 0 ? 0 : options.length - 1)
        : (index + step + options.length) % options.length].focus();
    }
  }

  return (
    <div ref={root} className="relative min-w-0" onKeyDown={handleKey}>
      <p className="truncate text-xs text-text-muted">Espacio de trabajo</p>
      <button ref={trigger} type="button" title="Cambiar empresa" aria-expanded={open}
        aria-keyshortcuts="Alt+E" onClick={() => setOpen(previous => !previous)}
        className="flex w-full max-w-56 items-center gap-2 rounded-lg text-left text-sm font-semibold text-text hover:text-primary sm:max-w-80">
        <Building2 size={17} className="shrink-0 text-secondary" />
        <span className="truncate">{activeCompany?.trade_name || activeCompany?.name || "Empresa activa"}</span>
        <ChevronDown size={15} className={`shrink-0 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <RdvUrbCompanyOptions onClose={close} />}
    </div>
  );
}

// El catálogo se consulta únicamente mientras el selector está abierto.
function RdvUrbCompanyOptions({ onClose }) {
  const navigate = useNavigate();
  const { activeCompany, clearCompany, selectCompany } = useRdvUrbCompany();
  const { filteredCompanies, search, setSearch, loading, error, retry } = useRdvUrbCompanies();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const panel = useRef(null);
  const request = useRef(null);

  useEffect(() => {
    panel.current.querySelector("input")?.focus();
    return () => request.current?.abort();
  }, []);

  async function choose(id) {
    if (busy) return;
    if (id === activeCompany?.id) return onClose();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setFailure("");
    try {
      await selectCompany(id, controller.signal);
      if (controller.signal.aborted) return;
      onClose();
      navigate("/datos", { replace: true, state: { companyEntry: true } });
    } catch (err) {
      if (!controller.signal.aborted) {
        setFailure(rdvUrbApiError(err));
        setBusy(false);
      }
    }
  }

  function handleViewCompanies() {
    onClose();
    clearCompany();
    navigate("/seleccionar-empresa");
  }

  return (
    <div ref={panel} aria-busy={busy}
      className="fixed inset-x-3 top-topbar z-50 mt-2 flex max-h-[75dvh] flex-col overflow-hidden rounded-xl border border-border bg-surface text-sm shadow-lg sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:w-88">
      <div className="border-b border-border p-3">
        <p className="mb-2 font-semibold text-text">Cambiar empresa</p>
        <RdvUrbCompanySearch compact value={search} onChange={setSearch} />
      </div>
      <div className="max-h-72 overflow-y-auto p-2">
        {loading ? <p role="status">Cargando empresas…</p> : error ? (
          <div role="alert">{error} <button type="button" onClick={retry} className="text-primary underline">Reintentar</button></div>
        ) : !filteredCompanies.length ? <p role="status" className="p-2 text-text-muted">Sin empresas coincidentes</p>
          : filteredCompanies.map(company => {
            const current = company.id === activeCompany?.id;
            return (
              <button key={company.id} type="button" disabled={busy} data-option data-company
                data-company-navigation={current ? undefined : ""} aria-current={current || undefined}
                onClick={() => choose(company.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-surface-muted focus-visible:outline-primary ${current ? "bg-surface-muted text-primary" : "text-text"}`}>
                <Building2 size={17} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{company.trade_name || company.name}</span>
                  <span className="block text-xs text-text-muted">{company.rfc || "RFC pendiente"}</span>
                </span>
                {current && <Check size={17} />}
              </button>
            );
          })}
      </div>
      {busy && <p role="status" className="px-3 py-1">Cambiando empresa…</p>}
      {failure && <p role="alert" className="px-3 py-1 text-danger">{failure}</p>}
      <div className="border-t border-border p-2">
        <button type="button" data-option data-company-navigation disabled={busy} onClick={handleViewCompanies}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 font-medium text-primary hover:bg-surface-muted">
          <LayoutGrid size={18} /> Ver todas las empresas
        </button>
      </div>
    </div>
  );
}
