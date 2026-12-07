import { useCallback } from "react";

import useRdvUrbBusinessQuery from "./useRdvUrbBusinessQuery.js";

import {
  rdvUrbBusinessService,
} from "../services/rdvUrbBusinessService.js";

export default function useRdvUrbParticipationSummary(
  companyId,
  businessId,
  date = null,
) {
  const loader = useCallback(
    () =>
      rdvUrbBusinessService.participationSummary(
        companyId,
        businessId,
        date,
      ),
    [companyId, businessId, date],
  );

  return useRdvUrbBusinessQuery(loader);
}