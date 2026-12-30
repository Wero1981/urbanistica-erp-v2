import { useEffect, useState } from "react";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { rdvUrbCatalogService as service } from "../services/rdvUrbCatalogService.js";

export default function useRdvUrbCatalog({ path, kind }, companyId) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    service.list(path, companyId, controller.signal).then(items => {
      if (!controller.signal.aborted) setRows(items.filter(item => !kind || item.kind === kind));
    }).catch(reason => {
      if (!controller.signal.aborted) setError(rdvUrbApiError(reason));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [path, companyId, kind, revision]);

  function reload() {
    setError("");
    setLoading(true);
    setRevision(value => value + 1);
  }

  async function save(id, payload) {
    if (busy) return false;
    setBusy(true);
    setFailure("");
    try {
      const item = await service.save(path, companyId, id, payload);
      setRows(previous => [...previous.filter(row => row.id !== item.id), item]
        .sort((a, b) => a.name.localeCompare(b.name, "es")));
      return true;
    } catch (reason) {
      setFailure(rdvUrbApiError(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { rows, loading, error, busy, failure, save, reload, clearFailure: () => setFailure("") };
}
