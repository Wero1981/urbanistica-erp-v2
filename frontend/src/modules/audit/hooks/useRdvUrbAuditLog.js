import { useEffect, useState } from "react";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { rdvUrbAuditService } from "../services/rdvUrbAuditService.js";

export default function useRdvUrbAuditLog() {
  const [query, setQuery] = useState({ page: 1 });
  const [result, setResult] = useState({});
  const [filters, setFilters] = useState({});
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    rdvUrbAuditService.list(query, signal).then(data => {
      if (!signal.aborted) setResult({ query, data });
    }).catch(error => {
      if (!signal.aborted) setResult(last => ({ ...last, query, error: rdvUrbApiError(error) }));
    });
    return () => controller.abort();
  }, [query]);

  function search(event) {
    event.preventDefault();
    const entries = Object.entries(filters).map(([key, value]) => [key, value.trim()]);
    setQuery({ ...Object.fromEntries(entries.filter(([, value]) => value)), page: 1 });
  }

  function clear() {
    setFilters({});
    setQuery({ page: 1 });
  }

  const loading = result.query !== query;
  return {
    filters, search, clear, selected, setSelected, loading,
    data: result.data ?? {}, error: loading ? "" : result.error,
    change: ({ target }) => setFilters({ ...filters, [target.name]: target.value }),
    page: query.page, go: page => setQuery({ ...query, page }),
  };
}
