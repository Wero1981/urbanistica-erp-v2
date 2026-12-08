/** Inventario acotado a la empresa; no simula registros cuando un servicio falta. */
import { useEffect, useRef, useState } from "react";
import { rdvUrbPropertyApiError, rdvUrbPropertyService } from "../services/rdvUrbPropertyService.js";

export default function useRdvUrbPropertyList(companyId, category) {
  const [records, setRecords] = useState([]);
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!companyId) throw new Error("Seleccione una empresa para continuar.");
        const [rows, catalog] = await Promise.all([category === "vehicle" ? rdvUrbPropertyService.listVehicles(companyId) : rdvUrbPropertyService.list(companyId), category === "vehicle" ? Promise.resolve([]) : rdvUrbPropertyService.listTypes(companyId)]);
        if (active) { setRecords(rows); setTypes(catalog); setError(""); }
      } catch (err) { if (active) setError(rdvUrbPropertyApiError(err)); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [companyId, category, attempt]);
  async function remove(record) {
    if (busy) return;
    if (!window.confirm(`¿Desea dar de baja ${record.asset.name}?`)) return;
    setBusy(true);
    try {
      if (category === "vehicle") await rdvUrbPropertyService.removeVehicle(companyId, record.id);
      else await rdvUrbPropertyService.remove(companyId, record.id);
      if (mounted.current) setRecords((current) => current.filter((item) => item.id !== record.id));
    } catch (err) { if (mounted.current) setError(rdvUrbPropertyApiError(err)); }
    finally { if (mounted.current) setBusy(false); }
  }
  return { records, types, loading, error, busy, remove, retry() { setLoading(true); setAttempt((value) => value + 1); } };
}
