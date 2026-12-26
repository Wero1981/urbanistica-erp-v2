/**
 * Hook para consultar y filtrar empresas.
 *
 * @module modules/companies/hooks/useRdvUrbCompanies
 */

import { useEffect, useMemo, useState } from "react";

import { rdvUrbCompanyService } from "../services/rdvUrbCompanyService.js";
import { useRdvUrbCompany } from "./useRdvUrbCompany.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";

/**
 * Administra el catálogo de empresas.
 *
 * @returns {Object} Estado y acciones del catálogo.
 */
export default function useRdvUrbCompanies(canManage = false) {
  const { activeCompany, clearCompany } = useRdvUrbCompany();
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [deletionNotice, setDeletionNotice] = useState(null);
  const [search, setSearch] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    /**
     * Recupera las empresas visibles desde Django.
     *
     * @async
     * @returns {Promise<void>}
     */
    async function loadCompanies() {
      try {
        const response = await rdvUrbCompanyService.getCompanies({ includeInactive: canManage });

        if (active) {
          setCompanies(response.companies);
          setError("");
        }
      } catch (err) {
        if (active) {
          setCompanies([]);
          setError(rdvUrbApiError(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadCompanies();

    return () => {
      active = false;
    };
  }, [attempt, canManage]);

  async function applyAction(company, action, payload) {
    if (!canManage) throw new Error("No tiene permiso para administrar empresas.");
    const { id } = company;
    setDeletionNotice(null);
    let updated;
    if (action === "reactivate") {
      updated = await rdvUrbCompanyService.reactivate(id);
    } else if (action === "deactivate") {
      await rdvUrbCompanyService.deactivate(id);
      updated = { ...company, is_active: false };
    } else if (action === "delete" && company.is_active === false && payload?.name === company.name &&
               payload.confirmation === "ELIMINAR" && payload.token) {
      const result = await rdvUrbCompanyService.deletePermanently(id, payload);
      setDeletionNotice({
        warning: Boolean(result?.warning),
        message: result?.warning || "Empresa eliminada definitivamente.",
      });
    } else {
      throw new Error("Verifique la acción y el nombre de la empresa.");
    }
    if (activeCompany?.id === id && !updated?.is_active) clearCompany();
    setCompanies(current => updated
      ? current.map(row => row.id === id ? updated : row)
      : current.filter(row => row.id !== id));
  }

  /**
   * Filtra las empresas por razón social,
   * nombre comercial o RFC.
   */
  const filteredCompanies = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return companies;

    return companies.filter((company) => {
      const values = [
        company.name,
        company.trade_name,
        company.rfc,
      ];

      return values
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [companies, search]);

  /**
   * Reintenta la consulta de empresas.
   *
   * @returns {void}
   */
  function retry() {
    setLoading(true);
    setAttempt((current) => current + 1);
  }

  return {
    companies,
    filteredCompanies,
    loading,
    error,
    search,
    setSearch,
    retry,
    applyAction,
    deletionNotice,
  };
}