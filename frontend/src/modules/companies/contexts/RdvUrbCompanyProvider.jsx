import { rdvUrbActivityService } from "../../../core/audit/rdvUrbActivityService.js";
import { useEffect, useState } from 'react';
import { RdvUrbCompanyContext } from "./RdvUrbCompanyContext.js";
import { rdvUrbGetCompany } from "../services/rdvUrbCompanyService.js";
const RDV_URB_COMPANY_STORAGE_KEY = 'urbanistica-v2.company';
export default function RdvUrbCompanyProvider({ children }) {
  const [activeCompany, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    async function restore() {
      try { const id = sessionStorage.getItem(RDV_URB_COMPANY_STORAGE_KEY); if (id) { const company = await rdvUrbGetCompany(id); if (active) setCompany(company); } }
      catch { sessionStorage.removeItem(RDV_URB_COMPANY_STORAGE_KEY); }
      finally { if (active) setLoading(false); }
    }
    restore();
    return () => { active = false; };
  }, []);
  async function refreshCompany(id, signal) {
    const company = await rdvUrbGetCompany(id, signal);
    signal?.throwIfAborted();
    sessionStorage.setItem(RDV_URB_COMPANY_STORAGE_KEY, String(company.id)); setCompany(company);
  }
  async function selectCompany(id, signal) {
    await refreshCompany(id, signal);
    void rdvUrbActivityService.selectCompany(id);
  }
  function clearCompany() { sessionStorage.removeItem(RDV_URB_COMPANY_STORAGE_KEY); setCompany(null); }
  return <RdvUrbCompanyContext.Provider value={{ activeCompany, loading, selectCompany, refreshCompany, clearCompany }}>{children}</RdvUrbCompanyContext.Provider>;
}
