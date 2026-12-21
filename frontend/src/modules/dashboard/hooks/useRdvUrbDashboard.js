import {
  useEffect,
  useState,
  useCallback,
} from "react";

import {
  rdvUrbDashboardService,
  rdvUrbDashboardApiError,
} from "../services/rdvUrbDashboardService.js";


export default function useRdvUrbDashboard(companyId, period) {

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [revision, setRevision] = useState(0);

  const startDate = period?.startDate;
  const endDate = period?.endDate;

  useEffect(() => {

    if (!companyId || !startDate || !endDate) {
      return;
    }

    const controller = new AbortController();

    async function loadDashboard() {

      setLoading(true);
      setError(null);
      setData(null);

      try {

        const summary =
          await rdvUrbDashboardService.getSummary(
            companyId,
            { startDate, endDate },
            controller.signal
          );

        if (!controller.signal.aborted) {
          setData(summary);
        }

      } catch (requestError) {

        if (!controller.signal.aborted) {
          setError(
            rdvUrbDashboardApiError(requestError)
          );
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => controller.abort();

  }, [companyId, startDate, endDate, revision]);


  const refresh = useCallback(() => {
    setRevision((current) => current + 1);
  }, []);


  return {
    data,
    loading,
    error,
    refresh,
  };
}
