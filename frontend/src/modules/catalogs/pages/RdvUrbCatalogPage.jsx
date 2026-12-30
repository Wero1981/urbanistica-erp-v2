import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BellRing, CircleCheck, CircleOff, LibraryBig, Pencil, Plus, RefreshCw } from "lucide-react";
import { useRdvUrbCompany } from "../../companies/index.js";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbIconButton from "../../../shared/components/workspace/RdvUrbIconButton.jsx";
import RdvUrbConfirmDialog from "../../../shared/components/workspace/RdvUrbConfirmDialog.jsx";
import RdvUrbCatalogForm from "../components/RdvUrbCatalogForm.jsx";
import useRdvUrbCatalog from "../hooks/useRdvUrbCatalog.js";
import { RDV_URB_CATALOGS, rdvUrbFilterCatalog } from "../utils/rdvUrbCatalog.js";

const modules = [...new Set(RDV_URB_CATALOGS.map(item => item.module))];
const control = "min-h-9 rounded-md border border-slate-400 bg-surface px-3 text-sm focus:ring-2 focus:ring-primary";

export default function RdvUrbCatalogPage() {
  const { activeCompany } = useRdvUrbCompany();
  const { state } = useLocation();
  const [catalog, setCatalog] = useState(RDV_URB_CATALOGS[0]);
  const company = catalog.kind ? activeCompany : null;
  return <section className="mx-[var(--rdv-gutter)] space-y-3 pb-5" aria-label="Catálogos">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <label className="grid gap-1 text-sm font-semibold">Catálogo
        <select className={control} value={catalog.title}
          onChange={event => setCatalog(RDV_URB_CATALOGS.find(item => item.title === event.target.value))}>
          {modules.map(module => <optgroup key={module} label={module}>
            {RDV_URB_CATALOGS.filter(item => item.module === module).map(item =>
              <option key={item.title}>{item.title}</option>)}
          </optgroup>)}
        </select>
      </label>
      <Link to="/administracion/alertas" state={state} className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
        <BellRing size={16}/>Configurar reglas de alertas
      </Link>
    </div>
    <div className="rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RdvSectionHeading icon={LibraryBig}>{catalog.title}</RdvSectionHeading>
        <RdvStatusBadge variant="info">{catalog.kind
          ? company ? `Empresa · ${company.trade_name || company.name}` : "Por empresa"
          : "Global · Todas las empresas"}</RdvStatusBadge>
      </div>
      <p className="mt-1 text-sm text-text-muted">{catalog.description}</p>
    </div>
    {catalog.kind && !company?.id
      ? <Link to="/seleccionar-empresa" className="block text-primary underline">Seleccione una empresa para administrar sus categorías</Link>
      : <RdvUrbCatalogList key={`${catalog.title}:${company?.id}`} catalog={catalog} companyId={company?.id}/>}
  </section>;
}

function RdvUrbCatalogList({ catalog, companyId }) {
  const { rows, busy, loading, error, failure, save, reload, clearFailure } = useRdvUrbCatalog(catalog, companyId);
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const [editor, setEditor] = useState(null);
  const [message, setMessage] = useState("");
  const filtered = rdvUrbFilterCatalog(rows, search, state);
  function open(record, toggle = false) {
    clearFailure();
    setMessage("");
    setEditor({ record, toggle });
  }
  function close() { setEditor(null); }
  async function submit(payload) {
    if (await save(editor.record.id, payload)) {
      setMessage(editor.toggle ? "Estado actualizado." : "Registro guardado.");
      close();
    }
  }
  const columns = [
    ...(!catalog.kind ? [{ key: "code", header: "Clave", className: "font-mono" }] : []),
    { key: "name", header: "Nombre", className: "font-medium break-words" },
    ...(catalog.prefix ? [{ key: "prefix", header: "Prefijo", className: "font-mono" }] : []),
    { key: "is_active", header: "Estado", render: row =>
      <RdvStatusBadge variant={row.is_active ? "success" : "neutral"}>{row.is_active ? "Activo" : "Inactivo"}</RdvStatusBadge> },
    { key: "actions", header: "Acciones", render: row => <div className="flex gap-1">
      <RdvUrbIconButton icon={Pencil} label={`Editar ${row.name}`} onClick={() => open(row)}/>
      <RdvUrbIconButton icon={row.is_active ? CircleOff : CircleCheck}
        label={`${row.is_active ? "Desactivar" : "Activar"} ${row.name}`} onClick={() => open(row, true)}/>
    </div> },
  ];
  return <>
    <div className="flex flex-wrap items-center gap-2">
      <RdvInput compact type="search" aria-label="Buscar registros" placeholder="Buscar registros"
        className={`${control} min-w-0 flex-1`} value={search} onChange={event => setSearch(event.target.value)}/>
      <select aria-label="Filtrar por estado" className={control} value={state} onChange={event => setState(event.target.value)}>
        <option value="">Todos los estados</option><option value="true">Activos</option><option value="false">Inactivos</option>
      </select>
      <span className="text-xs text-text-muted" role="status">{filtered.length} de {rows.length} registros</span>
      <RdvUrbIconButton icon={RefreshCw} label="Actualizar registros" disabled={loading} onClick={reload}/>
      <RdvUrbButton disabled={loading || Boolean(error)} onClick={() => open({})}><Plus size={16}/>Nuevo registro</RdvUrbButton>
    </div>
    {message && <p role="status" className="text-sm text-success">{message}</p>}
    <RdvDataTable compact caption={catalog.title} data={filtered} columns={columns} error={error} loading={loading}
      emptyDescription={rows.length ? "Cambie la búsqueda o el estado." : "Use Nuevo registro para comenzar."}/>
    {editor && (editor.toggle
      ? <RdvUrbConfirmDialog busy={busy} onCancel={close} confirmLabel={editor.record.is_active ? "Desactivar" : "Activar"}
          confirmVariant={editor.record.is_active ? "danger" : "primary"}
          onConfirm={() => submit({ is_active: !editor.record.is_active })}
          message={`¿${editor.record.is_active ? "Desactivar" : "Activar"} «${editor.record.name}»?`}>
          <p className="mt-2 text-sm text-text-muted">Los registros históricos conservarán su referencia.</p>
          {failure && <p role="alert" className="text-danger">{failure}</p>}
        </RdvUrbConfirmDialog>
      : <RdvUrbCatalogForm catalog={catalog} rows={rows} record={editor.record} busy={busy}
          failure={failure} onSave={submit} onCancel={close}/>)}
  </>;
}
