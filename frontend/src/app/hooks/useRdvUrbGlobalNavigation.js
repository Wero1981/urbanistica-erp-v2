import { useLocation } from "react-router-dom";
import { useRdvUrbCompany } from "../../modules/companies/index.js";
import { useRdvUrbAuth } from "../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanAccess } from "../../core/permissions/RDV_URB_ROLES.js";
import { RDV_URB_NAVIGATION } from "../config/RDV_URB_NAVIGATION.js";

export default function useRdvUrbGlobalNavigation() {
  const { activeCompany } = useRdvUrbCompany();
  const { user } = useRdvUrbAuth();
  const { pathname, search, hash, state } = useLocation();
  const global = pathname.startsWith("/administracion") || pathname.startsWith("/alertas");
  const module = RDV_URB_NAVIGATION.find(item => rdvUrbCanAccess(user.role, item.key));
  const fallback = activeCompany && module ? "/" + module.key : "/seleccionar-empresa";
  const origin = global ? state?.origin : { path: pathname + search + hash, company: activeCompany?.id };
  const valid = origin?.company === activeCompany?.id &&
    /^\/(datos|propiedades|negocios|finanzas|reportes|seleccionar-empresa)([/?#]|$)/.test(origin?.path);
  const path = valid ? origin.path : fallback;
  const fromAlerts = pathname.startsWith("/administracion") && state?.fromAlerts;
  const alertState = { origin: { path, company: activeCompany?.id } };
  const adminState = { ...alertState, fromAlerts: Boolean(fromAlerts || pathname.startsWith("/alertas")),
    alertSearch: pathname.startsWith("/alertas") ? search : state?.alertSearch };
  return {
    alertState, adminState,
    back: {
      to: fromAlerts ? { pathname: "/alertas", search: state?.alertSearch || "" } : path,
      state: fromAlerts ? alertState : undefined,
      label: fromAlerts ? "Volver al Centro de alertas" :
        path === "/seleccionar-empresa" ? "Volver al selector de empresas" : "Volver al espacio de trabajo",
    },
  };
}
