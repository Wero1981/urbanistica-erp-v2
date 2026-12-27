import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRdvUrbAuth } from "../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbActivityService } from "../../core/audit/rdvUrbActivityService.js";
import { useRdvUrbCompany } from "../../modules/companies/index.js";

export default function useRdvUrbLogout() {
  const navigate = useNavigate();
  const { signOut } = useRdvUrbAuth();
  const company = useRdvUrbCompany();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await rdvUrbActivityService.logout(company?.activeCompany?.id);
    } finally {
      company?.clearCompany();
      signOut();
      navigate("/login", { replace: true });
    }
  }

  return { loggingOut, handleLogout };
}
