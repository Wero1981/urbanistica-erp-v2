/**
 * Página de edición de datos empresariales.
 *
 * Organiza los formularios mediante pestañas y
 * administra el regreso a la ficha empresarial.
 *
 * @module modules/companies/pages/RdvUrbCompanyDataEditPage
 */

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useRdvUrbCompany } from "../hooks/useRdvUrbCompany.js";

import useRdvUrbCompanyData from "../hooks/useRdvUrbCompanyData.js";

import RdvUrbCompanyDataTabs from "../components/data/RdvUrbCompanyDataTabs.jsx";
import { RDV_URB_COMPANY_DATA_TABS } from "../config/RDV_URB_COMPANY_DATA_TABS.js";

import RdvUrbCompanyGeneralForm from "../components/data/forms/RdvUrbCompanyGeneralForm.jsx";

import RdvUrbCompanyFiscalForm from "../components/data/forms/RdvUrbCompanyFiscalForm.jsx";
import RdvUrbCompanyAddressesForm from "../components/data/forms/RdvUrbCompanyAddressesForm.jsx";
import RdvUrbCompanyPartnersForm from "../components/data/forms/RdvUrbCompanyPartnersForm.jsx";
import RdvUrbCompanyRepresentativesForm from "../components/data/forms/RdvUrbCompanyRepresentativesForm.jsx";

import RdvUrbCompanyBankAccountsForm from "../components/data/forms/RdvUrbCompanyBankAccountsForm.jsx";
/**
 * Renderiza la edición de la empresa activa.
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbCompanyDataEditPage() {
  const navigate = useNavigate();
  const { activeCompany, selectCompany } = useRdvUrbCompany();

  const [activeTab, setActiveTab] = useState("general");

  const {
    company,
    loading,
    saving,
    error,
    success,
    reload,
    save,
  } = useRdvUrbCompanyData(activeCompany?.id);

  /**
 * Guarda la sección activa y avanza a la siguiente
 * pestaña disponible cuando el backend confirma el guardado.
 *
 * @param {Object} payload - Información del formulario.
 * @returns {Promise<boolean>} Resultado del guardado.
 */
  function advance() {
    const currentIndex = RDV_URB_COMPANY_DATA_TABS.findIndex((tab) => tab.key === activeTab);
    const nextTab = RDV_URB_COMPANY_DATA_TABS[currentIndex + 1];
    if (nextTab) setActiveTab(nextTab.key);
    else navigate("/datos");
  }

  async function handleSave(payload) {
    const saved = await save(payload);

    if (!saved) {
      return false;
    }

    // Actualiza los datos compartidos de la empresa.
    try {
      await selectCompany(activeCompany.id);
    } catch (error) {
      console.error("No fue posible actualizar el contexto:", error);
    }

    advance();

    return true;
  }

  if (loading) {
    return (
      <p role="status" className="p-6">
        Cargando información empresarial...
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
          <p className="text-sm text-slate-500">
            Datos de la empresa
          </p>

          <h1 className="mt-1 text-2xl font-bold">
            Editar información
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            {company.name}
          </p>
        </div>

        <Link
          to="/datos"
          className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
        >
          Volver a la ficha
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div role="status" className="rounded-xl bg-green-50 p-4 text-green-700">
          {success}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <RdvUrbCompanyDataTabs
          value={activeTab}
          onChange={setActiveTab}
        />

        <div
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="mt-6"
        >
          {activeTab === "general" && (
            <RdvUrbCompanyGeneralForm
              key={company.id}
              company={company}
              onSave={handleSave}
              onCancel={() => navigate("/datos")}
              saving={saving}
            />
          )}

          {activeTab === "fiscal" && (
            <RdvUrbCompanyFiscalForm
              key={company.id}
              company={company}
              onSave={handleSave}
              onCancel={() => navigate("/datos")}
              saving={saving}
            />
          )}

          {activeTab === "domicilios" && (
            <RdvUrbCompanyAddressesForm
              companyId={company.id}
              onComplete={advance}
              onCancel={() => navigate("/datos")}
            />
          )}

          {activeTab === "socios" && (
            <RdvUrbCompanyPartnersForm
              companyId={company.id}
              onComplete={advance}
              onCancel={() => navigate("/datos")}
            />
          )}

          {activeTab === "representantes" && (
            <RdvUrbCompanyRepresentativesForm
              companyId={company.id}
              onComplete={advance}
              onCancel={() => navigate("/datos")}
            />
          )}
          {activeTab === "cuentas-bancarias" && (
            <RdvUrbCompanyBankAccountsForm
              key={company.id}
              companyId={company.id}
              onComplete={advance}
              onCancel={() => navigate("/datos")}
            />
          )}
        </div>
      </section>
    </div>
  );
}
