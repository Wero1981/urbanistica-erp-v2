import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import useRdvUrbPendingChanges from "../../../shared/hooks/useRdvUrbPendingChanges.js";
import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbPageHeader from "../../../shared/components/workspace/RdvUrbPageHeader.jsx";
import RdvUrbStatusBar from "../../../shared/components/workspace/RdvUrbStatusBar.jsx";
import { useRdvUrbCompany } from "../hooks/useRdvUrbCompany.js";
import useRdvUrbCompanyData from "../hooks/useRdvUrbCompanyData.js";
import { RDV_URB_COMPANY_DATA_TABS as tabs } from "../config/RDV_URB_COMPANY_DATA_TABS.js";
import RdvUrbCompanyDataTabs from "../components/data/RdvUrbCompanyDataTabs.jsx";
import RdvUrbCompanyDocuments from "../components/data/RdvUrbCompanyDocuments.jsx";
import RdvUrbCompanyGeneralView from "../components/data/views/RdvUrbCompanyGeneralView.jsx";
import RdvUrbCompanyRelationsView from "../components/data/views/RdvUrbCompanyRelationsView.jsx";
import RdvUrbCompanyGeneralForm from "../components/data/forms/RdvUrbCompanyGeneralForm.jsx";
import RdvUrbCompanyPeople from "../components/data/RdvUrbCompanyPeople.jsx";
import useRdvUrbCompanyPeople from "../hooks/useRdvUrbCompanyPeople.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import RdvUrbCompanyBankAccountsForm from "../components/data/forms/RdvUrbCompanyBankAccountsForm.jsx";

export default function RdvUrbCompanyDataPage({ editing = false }) {
  const { activeCompany } = useRdvUrbCompany();
  const { role } = useRdvUrbAuth();
  const { company, loading, error, reload } = useRdvUrbCompanyData(activeCompany?.id);
  if (loading) return <p role="status">Cargando ficha empresarial…</p>;
  if (!company) return <section role="alert">
    {error || "No hay información disponible."} <button onClick={reload}>Reintentar</button>
  </section>;
  const canWrite = rdvUrbCanWrite(role);
  return <RdvUrbCompanyWorkspace key={company.id} company={company}
    canWrite={canWrite} editing={editing && canWrite}/>;
}

function RdvUrbCompanyWorkspace({ company, editing, canWrite }) {
  const { selectCompany } = useRdvUrbCompany();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState(() => tabs.find(item => item.key === state?.tab)?.key ?? "general");
  const [visited, setVisited] = useState([tab]);
  const people = useRdvUrbCompanyPeople(visited.includes("socios") ? company.id : null);
  const [generalDirty, setGeneralDirty] = useState(false);
  const [bankDirty, setBankDirty] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [generalBusy, setGeneralBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState(false);
  const [editingRow, setEditingRow] = useState(false);
  const busy = generalBusy || rowBusy || committing;
  const dirty = generalDirty || bankDirty || people.dirty;
  const canLeave = useRdvUrbPendingChanges(dirty, busy || Boolean(people.modal));

  function select(next) {
    if (next === tab || busy || people.modal) return;
    if (!visited.includes(next)) setVisited(current => [...current, next]);
    setTab(next);
  }

  function back() {
    navigate("/datos", { state: { tab } });
  }

  async function saved() {
    setCommitting(true);
    setSaveError("");
    try {
      await people.commit();
      await selectCompany(company.id);
      back();
    } catch (error) {
      setSaveError("No se pudo completar el guardado. Las operaciones confirmadas se conservan. " + rdvUrbApiError(error));
    } finally {
      setCommitting(false);
    }
  }

  const rowActive = tab === "cuentas-bancarias" && editingRow;
  return <RdvUrbWorkspace>
    <RdvUrbPageHeader title={company.name}
      description={company.is_active ? "Empresa activa" : "Empresa inactiva"}
      actions={canWrite && !editing && <Link className="rounded border border-border px-2 py-1"
        to="/datos/editar" state={{ tab }}>Editar información</Link>}/>
    {saveError && <p role="alert" className="p-2 text-danger">{saveError}</p>}
    {tabs.map(({ key }) => {
      if (editing ? key === "general" || !visited.includes(key) : key !== tab) return null;
      return <div key={key} hidden={key !== tab} inert={committing || generalBusy} role="tabpanel" id={`panel-${key}`}
        aria-labelledby={`tab-${key}`} className="rdv-urb-compact min-h-0 flex-1 overflow-auto">
        {key === "general" && <>
          <RdvUrbCompanyGeneralView company={company}/>
          <RdvUrbCompanyRelationsView companyId={company.id} />
          <RdvUrbCompanyDocuments companyId={company.id} readOnly/>
        </>}
        {key === "socios" && <RdvUrbCompanyPeople companyId={company.id} people={people} busy={busy} readOnly={!editing}/>}
        {key === "cuentas-bancarias" && <RdvUrbCompanyBankAccountsForm companyId={company.id}
          readOnly={!editing} active={key === tab && !committing && !generalBusy} onBusy={setRowBusy} onEditing={setEditingRow} onDirty={setBankDirty}/>}
      </div>;
    })}
    {editing && <RdvUrbCompanyGeneralForm company={company} visible={tab === "general"}
      active={!rowActive && !rowBusy && !people.modal} blocked={bankDirty} committing={committing} dirty={generalDirty}
      onCancel={() => { if (canLeave()) back(); }} onSaved={saved}
      onInvalid={() => select("general")} onBusy={setGeneralBusy} onDirty={setGeneralDirty}/>}
    <RdvUrbCompanyDataTabs value={tab} onChange={select}/>
    <RdvUrbStatusBar actions={company.rfc}>
      {busy ? "Procesando…" : bankDirty && !rowActive ? "Guarde o cancele el registro en Cuentas bancarias" :
        dirty ? "Cambios sin guardar · Ctrl+Enter" : editing ? "Edición" : "Consulta"}
    </RdvUrbStatusBar>
  </RdvUrbWorkspace>;
}
