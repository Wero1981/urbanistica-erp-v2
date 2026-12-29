import { useEffect, useState } from "react";
import { rdvUrbAuditService } from "../services/rdvUrbAuditService.js";

export default function useRdvUrbConnections() {
  const [query, setQuery] = useState({ page: 1 });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let controller;
    async function load() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      setLoading(true);
      try {
        const result = await rdvUrbAuditService.connections(query, signal);
        if (!signal.aborted) {
          setData(result);
          setError("");
        }
      } catch (failure) {
        if ([401, 403].includes(failure.response?.status)) clearInterval(timer);
        if (!signal.aborted) {
          setData(null);
          setError("No se pudieron consultar las conexiones.");
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 15000);
    return () => {
      controller?.abort();
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [query]);

  function search(event) {
    event.preventDefault();
    setData(null);
    setQuery({ ...Object.fromEntries(new FormData(event.currentTarget)), page: 1 });
  }

  return { data, loading, error, search, go: page => setQuery({ ...query, page }) };
}
