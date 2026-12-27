import { Files, Landmark } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import useRdvUrbPendingChanges from "../../../shared/hooks/useRdvUrbPendingChanges.js";
import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbPageHeader from "../../../shared/components/workspace/RdvUrbPageHeader.jsx";
import RdvUrbStatusBar from "../../../shared/components/workspace/RdvUrbStatusBar.jsx";
import { useRdvUrbCompany } from "../hooks/useRdvUrbCompany.js";
import useRdvUrbCompanyData from "../hooks/useRdvUrbCompanyData.js";
import { RDV_URB_COMPANY_DATA_SECTIONS as sections } from "../config/RDV_URB_COMPANY_DATA_SECTIONS.js";
import useRdvSectionNavigation from "../../../shared/hooks/useRdvSectionNavigation.js";
import { useRdvUrbSectionShortcuts } from "../../../core/navigation/hooks/useRdvUrbSectionShortcuts.js";
import RdvUrbFormSection from "../../../shared/components/workspace/RdvUrbFormSection.jsx";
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
  const { user } = useRdvUrbAuth();
  const { company, loading, error, reload } = useRdvUrbCompanyData(activeCompany?.id);
  if (loading) return <p role="status">Cargando ficha empresarial…</p>;
  if (!company) return <section role="alert">
    {error || "No hay información disponible."} <button onClick={reload}>Reintentar</button>
  </section>;
  const canWrite = rdvUrbCanWrite(user.role, "datos");
  return <RdvUrbCompanyWorkspace key={company.id} company={company}
    canWrite={canWrite} editing={editing && canWrite}/>;
}

function RdvUrbCompanyWorkspace({ company, editing, canWrite }) {
  const { refreshCompany } = useRdvUrbCompany();
  const navigate = useNavigate();
  const { contentRef, goToSection } = useRdvSectionNavigation();
  const people = useRdvUrbCompanyPeople(company.id);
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

  useRdvUrbSectionShortcuts({
    id: "companies.data", items: sections, onChange: goToSection,
    enabled: !busy && !people.modal,
  });

  function back() {
    navigate("/datos");
  }

  async function saved() {
    setCommitting(true);
    setSaveError("");
    try {
      await people.commit();
      await refreshCompany(company.id);
      back();
    } catch (error) {
      setSaveError("No se pudo completar el guardado. Las operaciones confirmadas se conservan. " + rdvUrbApiError(error));
    } finally {
      setCommitting(false);
    }
  }

  const relations = <div inert={committing || generalBusy}>
    <div data-section="socios" tabIndex={-1} role="region" aria-label="Socios y representante legal">
      <RdvUrbCompanyPeople companyId={company.id} people={people} busy={busy} readOnly={!editing}/>
    </div>
    <RdvUrbFormSection title="Cuentas bancarias" icon={Landmark} shortcut="Alt+3">
      <RdvUrbCompanyBankAccountsForm companyId={company.id} readOnly={!editing}
        active={!committing && !generalBusy && !people.modal}
        onBusy={setRowBusy} onEditing={setEditingRow} onDirty={setBankDirty}/>
    </RdvUrbFormSection>
  </div>;

  return <RdvUrbWorkspace contrast>
    <RdvUrbPageHeader title={company.name}
      description={company.is_active ? "Empresa activa" : "Empresa inactiva"}
      actions={canWrite && !editing && <Link className="rounded border border-border px-2 py-1"
        to="/datos/editar">Editar información</Link>}/>
    {saveError && <p role="alert" className="p-2 text-danger">{saveError}</p>}
    {editing ? (
      <RdvUrbCompanyGeneralForm company={company} contentRef={contentRef}
        active={!editingRow && !rowBusy && !people.modal} blocked={bankDirty} committing={committing} dirty={generalDirty}
        onCancel={() => { if (canLeave()) back(); }} onSaved={saved}
        onBusy={setGeneralBusy} onDirty={setGeneralDirty}>
        {relations}
      </RdvUrbCompanyGeneralForm>
    ) : (
      <div ref={contentRef} className="rdv-urb-compact min-h-0 flex-1 overflow-auto">
        <div data-section="general" tabIndex={-1} role="region" aria-label="Información empresarial">
          <RdvUrbCompanyGeneralView company={company}/>
          <RdvUrbCompanyRelationsView companyId={company.id}/>
        </div>
        {relations}
        <RdvUrbFormSection title="Documentación" icon={Files}>
          <RdvUrbCompanyDocuments companyId={company.id} readOnly/>
        </RdvUrbFormSection>
      </div>
    )}
    <RdvUrbStatusBar actions={company.rfc}>
      {busy ? "Procesando…" : editingRow || bankDirty ? "Guarde o cancele el registro en Cuentas bancarias" :
        dirty ? "Cambios sin guardar · Ctrl+Enter" : editing ? "Edición" : "Consulta"}
    </RdvUrbStatusBar>
  </RdvUrbWorkspace>;
}
