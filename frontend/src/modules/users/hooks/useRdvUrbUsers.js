import { useEffect, useState } from "react";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { rdvUrbUserService } from "../services/rdvUrbUserService.js";

export default function useRdvUrbUsers() {
  const { user, signOut, refreshUser } = useRdvUrbAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    rdvUrbUserService.list(signal)
      .then(rows => { if (!signal.aborted) setUsers(rows); })
      .catch(err => { if (!signal.aborted) setError(rdvUrbApiError(err)); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setLoading(true);
    setError("");
    setAttempt(current => current + 1);
  }

  function open(record = null, toggleStatus = false) {
    setMessage("");
    setSaveError("");
    setModal({ record, toggleStatus });
  }

  async function save(values) {
    if (saving || !modal) return;
    const { record, toggleStatus } = modal;
    const deactivate = toggleStatus && record.is_active;
    setSaving(true);
    setSaveError("");
    try {
      let saved;
      if (deactivate) {
        await rdvUrbUserService.deactivate(record.id);
        saved = { ...record, is_active: false };
      } else {
        saved = await rdvUrbUserService.save(record?.id, values);
      }
      setUsers(rows => record ? rows.map(row => row.id === saved.id ? saved : row) : [saved, ...rows]);
      setModal(null);
      setMessage(deactivate ? "Usuario desactivado." : record ? "Usuario actualizado." : "Usuario creado.");
      if (saved.id === user.id) {
        if (!saved.is_active) signOut();
        else await refreshUser();
      }
    } catch (err) {
      const details = err.response?.data;
      const validation = err.response?.status === 400 && details && typeof details === "object";
      setSaveError(validation ? Object.values(details).flat().join(" ") : rdvUrbApiError(err));
      if (toggleStatus) setModal(null);
    } finally {
      setSaving(false);
    }
  }

  return { users, loading, error, retry, modal, open, close: () => !saving && setModal(null),
    saving, save, saveError, message };
}
