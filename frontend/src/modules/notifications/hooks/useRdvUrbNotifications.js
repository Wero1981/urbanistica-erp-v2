import { useEffect, useState } from "react";
import { rdvUrbNotificationService as api } from "../services/rdvUrbNotificationService.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";

const changed = "rdv-urb-notifications-changed";

export function rdvUrbRefreshNotifications() {
  window.dispatchEvent(new Event(changed));
}

export default function useRdvUrbNotifications(scope, view) {
  const [result, setResult] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (view === "idle") return;
    let controller;
    async function load() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const data = view === "rules" ? await api.rules(scope, signal)
          : view === "summary" ? await api.summary(signal)
          : view === "company" ? await api.companyAlerts(scope, signal)
          : await api.inbox(view, signal);
        if (!signal.aborted) setResult({ scope, view, data });
      } catch (error) {
        if (!signal.aborted) setResult({ scope, view, error: rdvUrbApiError(error) });
      }
    }
    function refresh() {
      if (!document.hidden) load();
    }
    load();
    const timer = view === "rules" ? null : setInterval(refresh, 60000);
    window.addEventListener(changed, load);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      controller?.abort();
      window.removeEventListener(changed, load);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [scope, view, attempt]);
  const loading = result.scope !== scope || result.view !== view;
  return { ...(loading ? {} : result), loading, reload: () => retry(value => value + 1) };
}
