/**
 * Pantalla principal de selección de empresas.
 *
 * Coordina la consulta, búsqueda, selección y creación
 * de empresas en Urbanística ERP V2.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { useRdvUrbCompany } from "../hooks/useRdvUrbCompany.js";

import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { RDV_URB_ROLES } from "../../../core/permissions/RDV_URB_ROLES.js";

import useRdvUrbCompanies from "../hooks/useRdvUrbCompanies.js";

import RdvUrbCompanyGrid from "../components/RdvUrbCompanyGrid.jsx";
import RdvUrbCompanySearch from "../components/RdvUrbCompanySearch.jsx";

import RdvButton from "../../../shared/components/ui/RdvButton.jsx";

/**
 * Coordina el selector de empresas.
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbSelectCompanyPage() {
  const navigate = useNavigate();

  const { role, signOut } = useRdvUrbAuth();
  const { selectCompany, clearCompany } = useRdvUrbCompany();

  const {
    companies,
    filteredCompanies,
    loading,
    error,
    search,
    setSearch,
    retry,
  } = useRdvUrbCompanies();

  const [selecting, setSelecting] = useState(null);
  const [selectionError, setSelectionError] = useState("");

  const canCreate = ["administrador", "capturista"].includes(role);

  /**
   * Selecciona una empresa y abre su Dashboard.
   *
   * @param {number|string} id - Identificador de la empresa.
   * @returns {Promise<void>}
   */
  async function handleSelect(id) {
    setSelecting(id);
    setSelectionError("");

    try {
      await selectCompany(id);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setSelectionError(rdvUrbApiError(err));
    } finally {
      setSelecting(null);
    }
  }

  /**
   * Cierra la sesión actual.
   *
   * @returns {void}
   */
  function handleLogout() {
    clearCompany();
    signOut();
    navigate("/login", { replace: true });
  }

  return (
    <main className="min-h-screen bg-background px-5 py-12 sm:px-8">
      <div className="mx-auto max-w-6xl">

        <header className="mb-12 flex items-center justify-between">
          <h1 className="text-xl font-semibold">
            Urbanística ERP V2
          </h1>

          <RdvButton variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </RdvButton>
        </header>

        <p className="mb-3 text-sm text-primary">
          Rol global: {RDV_URB_ROLES[role] || role}
        </p>

        <h2 className="mb-4 text-3xl font-semibold">
          Seleccione su espacio de trabajo
        </h2>

        <RdvUrbCompanySearch
          value={search}
          onChange={setSearch}
          canCreate={canCreate}
          onCreate={() => navigate("/crear-empresa")}
        />

        {(error || selectionError) && (
          <div role="alert" className="mb-6 rounded-xl bg-danger-soft p-4 text-danger">
            {error || selectionError}

            {error && (
              <RdvButton variant="secondary" onClick={retry}>
                Reintentar
              </RdvButton>
            )}
          </div>
        )}

        {loading ? (
          <p role="status">Cargando empresas...</p>
        ) : (
          <>
            {!error && companies.length === 0 && (
              <p>No hay empresas registradas.</p>
            )}

            {!error && companies.length > 0 && filteredCompanies.length === 0 && (
              <p>No se encontraron empresas.</p>
            )}

            {!error && (
              <RdvUrbCompanyGrid
                companies={filteredCompanies}
                onSelect={handleSelect}
                selecting={selecting}
              />
            )}
          </>
        )}

      </div>
    </main>
  );
}