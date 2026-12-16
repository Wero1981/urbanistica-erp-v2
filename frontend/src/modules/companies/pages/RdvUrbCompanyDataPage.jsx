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
import RdvUrbCompanyPartnersForm from "../components/data/forms/RdvUrbCompanyPartnersForm.jsx";
import RdvUrbCompanyRepresentativesForm from "../components/data/forms/RdvUrbCompanyRepresentativesForm.jsx";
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
  return <RdvUrbCompanyWorkspace key={company.id} company={company} reload={reload}
    canWrite={canWrite} editing={editing && canWrite}/>;
}

function RdvUrbCompanyWorkspace({ company, editing, canWrite, reload }) {
  const { selectCompany } = useRdvUrbCompany();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState(() => tabs.find(item => item.key === state?.tab)?.key ?? "general");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const canLeave = useRdvUrbPendingChanges(dirty, busy);
  function select(next) {
    if (next === tab || !canLeave()) return;
    setDirty(false);
    setTab(next);
  }
  function back() {
    if (canLeave()) navigate("/datos", { state: { tab } });
  }
  function advance() {
    const next = tabs[tabs.findIndex(item => item.key === tab) + 1];
    if (next) select(next.key);
    else back();
  }
  const controls = { companyId: company.id, onComplete: advance, onCancel: back,
    onDirty: setDirty, onBusy: setBusy, readOnly: !editing };
  return <RdvUrbWorkspace>
    <RdvUrbPageHeader title={company.name}
      description={company.is_active ? "Empresa activa" : "Empresa inactiva"}
      actions={canWrite && <Link className="rounded border border-border px-2 py-1"
        to={editing ? "/datos" : "/datos/editar"} state={{ tab }}>
        {editing ? "Volver a la ficha" : "Editar información"}
      </Link>}/>
    <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} key={tab}
      className="rdv-urb-compact min-h-0 flex-1 overflow-auto">
      {tab === "general" && (editing ?
        <RdvUrbCompanyGeneralForm company={company} onCancel={back} onBusy={setBusy} onDirty={setDirty}
          onSaved={async () => { await selectCompany(company.id); await reload(); }}/> :
        <>
          <RdvUrbCompanyGeneralView company={company}/>
          <RdvUrbCompanyRelationsView companyId={company.id} section={tab}/>
          <RdvUrbCompanyDocuments companyId={company.id} readOnly/>
        </>)}
      {tab === "socios" && <RdvUrbCompanyPartnersForm {...controls}/>}
      {tab === "representantes" && (editing ? <RdvUrbCompanyRepresentativesForm {...controls}/> :
        <RdvUrbCompanyRelationsView companyId={company.id} section={tab}/>)}
      {tab === "cuentas-bancarias" && <RdvUrbCompanyBankAccountsForm {...controls}/>}
    </div>
    <RdvUrbCompanyDataTabs value={tab} onChange={select}/>
    <RdvUrbStatusBar actions={company.rfc}>
      {busy ? "Procesando…" : dirty ? "Cambios sin guardar · Ctrl+Enter" : editing ? "Edición" : "Consulta"}
    </RdvUrbStatusBar>
  </RdvUrbWorkspace>;
}
