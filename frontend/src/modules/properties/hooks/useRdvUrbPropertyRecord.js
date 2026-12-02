/** Carga y guardado del contrato inmobiliario disponible, con control de respuestas tardías. */
import { useEffect, useRef, useState } from "react";
import { rdvUrbPropertyApiError, rdvUrbPropertyService } from "../services/rdvUrbPropertyService.js";

export default function useRdvUrbPropertyRecord(companyId, id, category) {
  const [record, setRecord] = useState(null);
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!companyId) throw new Error("Seleccione una empresa para continuar.");
        if (category === "vehicle") {
          if (id) throw new Error("La consulta de vehículos todavía no está disponible.");
          return;
        }
        const [catalog, current] = await Promise.all([
          rdvUrbPropertyService.listTypes(companyId),
          id ? rdvUrbPropertyService.get(companyId, id) : Promise.resolve(null),
        ]);
        if (active) { setTypes(catalog); setRecord(current); setLoadError(""); }
      } catch (err) { if (active) setLoadError(rdvUrbPropertyApiError(err)); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [companyId, id, category, attempt]);

  async function save(payload) {
    if (lock.current || loading || loadError || category !== "property") return null;
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      const saved = id ? await rdvUrbPropertyService.update(companyId, id, payload) : await rdvUrbPropertyService.create(companyId, payload);
      if (saved?.id == null || !saved.asset || (id && String(saved.id) !== String(id))) throw new Error("No se pudo confirmar el registro guardado. Consulte el listado antes de reintentar.");
      return mounted.current ? saved : null;
    } catch (err) { if (mounted.current) setError(rdvUrbPropertyApiError(err)); return null; }
    finally { lock.current = false; if (mounted.current) setSaving(false); }
  }
  return { record, types, loading, saving, error, loadError, save,
    retry() { setLoading(true); setAttempt((value) => value + 1); } };
}
