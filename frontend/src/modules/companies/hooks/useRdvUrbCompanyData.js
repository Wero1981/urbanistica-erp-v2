/**
 * Hook para consultar y actualizar los datos de una empresa.
 *
 * @module modules/companies/hooks/useRdvUrbCompanyData
 */

import { useCallback, useEffect, useState } from "react";

import {
  rdvUrbGetCompany,
  rdvUrbUpdateCompany,
} from "../services/rdvUrbCompanyService.js";

import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";

/**
 * Administra la información de una empresa.
 *
 * @param {number|string} companyId - Identificador de empresa.
 * @returns {Object} Datos, estados y operaciones.
 */
export default function useRdvUrbCompanyData(companyId) {
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  /**
   * Consulta la información actual de la empresa.
   *
   * @returns {Promise<void>}
   */
  const reload = useCallback(async () => {
    if (companyId == null) {
      setCompany(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await rdvUrbGetCompany(companyId);
      setCompany(data);
    } catch (err) {
      setError(rdvUrbApiError(err));
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    const timer = setTimeout(() => void reload(), 0);
    return () => clearTimeout(timer);
  }, [reload]);

  /**
   * Guarda cambios parciales de la empresa.
   *
   * @param {Object} payload - Información modificada.
   * @returns {Promise<boolean>} Resultado de la operación.
   */
  async function save(payload) {
    if (companyId == null || saving) {
      return false;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const updated = await rdvUrbUpdateCompany(companyId, payload);

      setCompany(updated);
      setSuccess("Los datos se guardaron correctamente.");

      return true;
    } catch (err) {
      setError(rdvUrbApiError(err));
      return false;
    } finally {
      setSaving(false);
    }
  }

  return {
    company: String(company?.id) === String(companyId) ? company : null,
    loading,
    saving,
    error,
    success,
    reload,
    save,
  };
}
