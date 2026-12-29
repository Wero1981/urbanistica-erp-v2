import { useEffect } from "react";
import { rdvUrbActivityService } from "../../core/audit/rdvUrbActivityService.js";
import { useRdvUrbCompany } from "../../modules/companies/index.js";

export default function RdvUrbHeartbeat() {
  const { activeCompany, loading } = useRdvUrbCompany();
  const companyId = activeCompany?.id;
  useEffect(() => {
    if (loading) return;
    const beat = () => rdvUrbActivityService.heartbeat(companyId);
    const first = setTimeout(beat, 0);
    const timer = setInterval(beat, 30000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [companyId, loading]);
  return null;
}
