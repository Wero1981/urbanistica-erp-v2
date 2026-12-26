import { useEffect, useState } from "react";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import useRdvUrbPendingChanges from "../../../shared/hooks/useRdvUrbPendingChanges.js";
import { rdvUrbRoleService } from "../services/rdvUrbRoleService.js";

export default function useRdvUrbRolePermissions() {
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  useRdvUrbPendingChanges(dirty, saving);

  useEffect(() => {
    const controller = new AbortController();
    rdvUrbRoleService.load(controller.signal).then(data => {
      if (controller.signal.aborted) return;
      if (!data.administrador || !data.capturista || !data.consulta) {
        throw new Error("Faltan roles globales.");
      }
      setSaved(data);
      setDraft(data);
    }).catch(err => {
      if (!controller.signal.aborted) setError(rdvUrbApiError(err));
    });
    return () => controller.abort();
  }, [attempt]);

  function change(role, module, level) {
    setMessage("");
    setError("");
    setDraft(current => ({ ...current, [role]: { ...current[role], [module]: level } }));
  }

  async function save() {
    if (!dirty || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await rdvUrbRoleService.save(draft);
      setSaved(result);
      setDraft(result);
      setMessage("Permisos guardados para todas las empresas.");
    } catch (err) {
      setError(rdvUrbApiError(err));
    } finally {
      setSaving(false);
    }
  }
  function cancel() {
    setDraft(saved);
    setError("");
  }
  function retry() {
    setError("");
    setAttempt(value => value + 1);
  }
  return { saved, draft, dirty, saving, change, save, cancel, message, error, retry };
}
