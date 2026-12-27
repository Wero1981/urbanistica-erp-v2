/**
 * Pantalla principal de selección de empresas.
 *
 * Coordina la consulta, búsqueda, selección y creación
 * de empresas en Urbanística ERP V2.
 */

import { useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { useRdvUrbCompany } from "../hooks/useRdvUrbCompany.js";

import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { RDV_URB_ROLES, rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";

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

  const { role, user } = useRdvUrbAuth();
  const canManage = role === "administrador";
  const { selectCompany } = useRdvUrbCompany();

  const {
    companies,
    filteredCompanies,
    loading,
    error,
    search,
    setSearch,
    retry,
    applyAction,
    deletionNotice,
  } = useRdvUrbCompanies(canManage);

  const [selecting, setSelecting] = useState(null);
  const [selectionError, setSelectionError] = useState("");

  const pendingSelection = useRef(null);

  // Una respuesta tardía no debe cambiar la empresa ni la ruta al salir del selector.
  useLayoutEffect(() => () => pendingSelection.current?.abort(), []);

  const canCreate = rdvUrbCanWrite(user.role, "datos");

  /**
   * Selecciona una empresa y abre su ficha.
   *
   * @param {number|string} id - Identificador de la empresa.
   * @returns {Promise<void>}
   */
  async function handleSelect(id) {
    pendingSelection.current?.abort();
    const request = new AbortController();
    pendingSelection.current = request;
    setSelecting(id);
    setSelectionError("");

    try {
      await selectCompany(id, request.signal);
      if (request.signal.aborted) return;
      navigate("/datos", { replace: true, state: { companyEntry: true } });
    } catch (err) {
      if (!request.signal.aborted) setSelectionError(rdvUrbApiError(err));
    } finally {
      if (!request.signal.aborted) {
        pendingSelection.current = null;
        setSelecting(null);
      }
    }
  }

  return (
    <main className="bg-background text-compact px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl">

        <p className="mb-3 text-xs text-primary">
          Rol global: {RDV_URB_ROLES[role] || role}
        </p>

        <h1 className="mb-4 text-lg font-semibold">
          Seleccione su espacio de trabajo
        </h1>

        <RdvUrbCompanySearch
          value={search}
          onChange={setSearch}
          canCreate={canCreate}
          onCreate={() => navigate("/crear-empresa")}
        />

        {deletionNotice && <p role={deletionNotice.warning ? "alert" : "status"}
          className={`mb-4 rounded-lg p-3 ${deletionNotice.warning ? "bg-warning-soft text-warning" : "bg-success-soft text-success"}`}>
          {deletionNotice.message}
        </p>}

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
                onAction={canManage ? applyAction : undefined}
                selecting={selecting}
              />
            )}
          </>
        )}

      </div>
    </main>
  );
}