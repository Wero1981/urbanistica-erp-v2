/**
 * Ficha empresarial de Urbanística ERP V2.
 *
 * Presenta un resumen de la información de la empresa
 * activa y permite navegar a la pantalla de edición.
 *
 * @module modules/companies/pages/RdvUrbCompanyDataPage
 */

import { useState } from "react";
import RdvUrbCompanyDataTabs from "../components/data/RdvUrbCompanyDataTabs.jsx";
import RdvUrbCompanyDocuments from "../components/data/RdvUrbCompanyDocuments.jsx";
import RdvUrbCompanyBankAccountsForm from "../components/data/forms/RdvUrbCompanyBankAccountsForm.jsx";
import { Link } from "react-router-dom";

import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { useRdvUrbCompany } from "../hooks/useRdvUrbCompany.js";

import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";

import useRdvUrbCompanyData from "../hooks/useRdvUrbCompanyData.js";

import RdvUrbCompanySummary from "../components/data/RdvUrbCompanySummary.jsx";
import RdvUrbCompanyGeneralView from "../components/data/views/RdvUrbCompanyGeneralView.jsx";
import RdvUrbCompanyRelationsView from "../components/data/views/RdvUrbCompanyRelationsView.jsx";
import RdvDataField from "../../../shared/components/ui/RdvDataField.jsx";

/**
 * Renderiza la ficha de consulta de la empresa activa.
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbCompanyDataPage() {
  const [activeTab, setActiveTab] = useState("general");
  const { activeCompany } = useRdvUrbCompany();
  const { role } = useRdvUrbAuth();

  const {
    company,
    loading,
    error,
    reload,
  } = useRdvUrbCompanyData(activeCompany?.id);

  if (loading) {
    return (
      <p role="status" className="p-6">
        Cargando ficha empresarial...
      </p>
    );
  }

  if (!company) {
    return (
      <section role="alert" className="space-y-4 p-6">
        <h1 className="text-xl font-semibold">
          No fue posible cargar la empresa
        </h1>

        <p>{error || "No hay información disponible."}</p>

        <button
          type="button"
          onClick={reload}
          className="rounded-lg border px-4 py-2"
        >
          Reintentar
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Datos de la empresa
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Resumen de la información registrada.
          </p>
        </div>

        {rdvUrbCanWrite(role) && (
          <Link
            to="/datos/editar"
            className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white hover:bg-slate-800"
          >
            Editar información
          </Link>
        )}
      </div>

      <RdvUrbCompanySummary company={company} />

      <RdvUrbCompanyDataTabs value={activeTab} onChange={setActiveTab} />
      <div id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`} className="space-y-6">
        {activeTab === "general" && <>
          <RdvUrbCompanyGeneralView company={company} />
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold">Información fiscal</h2>
            <dl className="mt-6 grid gap-6 md:grid-cols-2">
              <RdvDataField label="RFC" value={company.rfc} />
              <RdvDataField label="Régimen fiscal" value={company.tax_regime} />
            </dl>
          </section>
        </>}
        {activeTab !== "cuentas-bancarias" && (
          <RdvUrbCompanyRelationsView key={`${company.id}-${activeTab}`} companyId={company.id} section={activeTab} />
        )}
        {activeTab === "general" && <RdvUrbCompanyDocuments key={company.id} companyId={company.id} readOnly />}
        {activeTab === "cuentas-bancarias" && <RdvUrbCompanyBankAccountsForm key={company.id} companyId={company.id} readOnly />}
      </div>
    </div>
  );
}
