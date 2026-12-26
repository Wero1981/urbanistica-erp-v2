import {
  useEffect,
  useState,
  useCallback,
} from "react";

import {
  rdvUrbReportsService,
  rdvUrbReportsApiError,
} from "../services/rdvUrbReportsService.js";


export default function useRdvUrbReports(companyId, period) {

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

    async function loadReports() {

      setLoading(true);
      setError(null);
      setData(null);

      try {

        const summary =
          await rdvUrbReportsService.getSummary(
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
            rdvUrbReportsApiError(requestError)
          );
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadReports();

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
