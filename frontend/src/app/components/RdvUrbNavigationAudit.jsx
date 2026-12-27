import { useEffect } from "react";
import { rdvUrbActivityService } from "../../core/audit/rdvUrbActivityService.js";

export default function RdvUrbNavigationAudit({ destination, companyId }) {
  useEffect(() => {
    // Descartar montajes transitorios y redirecciones antes de notificar la entrada.
    const timer = setTimeout(() => rdvUrbActivityService.navigate(destination, companyId), 0);
    return () => clearTimeout(timer);
  }, [destination, companyId]);
  return null;
}
