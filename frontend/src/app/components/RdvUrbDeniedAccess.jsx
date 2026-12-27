import { useEffect, useRef, useState } from "react";
import { matchPath, useLocation } from "react-router-dom";
import { rdvUrbActivityService } from "../../core/audit/rdvUrbActivityService.js";
import { useRdvUrbCompany } from "../../modules/companies/index.js";

import RdvUrbAccessPage from "../pages/RdvUrbAccessPage.jsx";
import { RDV_URB_NAVIGATION } from "../config/RDV_URB_NAVIGATION.js";

const routes = [
  "/administracion", "/crear-empresa", "/datos", "/datos/editar", "/datos/socios/:id",
  "/propiedades", "/negocios", "/negocios/nuevo", "/negocios/:id", "/finanzas",
  "/finanzas/:id", "/reportes", "/dashboard",
  ...["inmuebles", "vehiculos"].flatMap(section =>
    ["", "/nuevo", "/:id", "/:id/editar"].map(suffix => `/propiedades/${section}${suffix}`)),
];

export default function RdvUrbDeniedAccess() {
  const { activeCompany } = useRdvUrbCompany();
  const { key, pathname } = useLocation();
  const [result, setResult] = useState(null);
  const sent = useRef(null);
  // La configuración comparte la autorización y el registro de acceso de Administración.
  const route = matchPath("/administracion/*", pathname)
    ? "/administracion"
    : routes.find(pattern => matchPath(pattern, pathname));
  const module = route?.split("/")[1];
  const label = { administracion: "Administración", "crear-empresa": "Crear empresa", dashboard: "Reportes" }[module]
    || RDV_URB_NAVIGATION.find(item => item.key === module)?.label;
  useEffect(() => {
    if (!route || sent.current === key) return;
    sent.current = key;
    rdvUrbActivityService.denied(route, activeCompany?.id).then(attempts => setResult({ key, attempts }));
  }, [key, route, activeCompany?.id]);
  return <RdvUrbAccessPage status={route ? 403 : 404} section={label}
    attempts={result?.key === key ? result.attempts : null}/>;
}
