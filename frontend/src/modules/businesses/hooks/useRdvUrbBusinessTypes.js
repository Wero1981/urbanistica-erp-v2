import { useCallback } from "react";

import useRdvUrbBusinessQuery from "./useRdvUrbBusinessQuery.js";
import { rdvUrbBusinessService } from "../services/rdvUrbBusinessService.js";

/**
 * Consulta los tipos de negocios disponibles.
 */
export default function useRdvUrbBusinessTypes(companyId) {
  const loader = useCallback(
    () => rdvUrbBusinessService.listTypes(companyId),
    [companyId]
  );

  return useRdvUrbBusinessQuery(loader);
}
