import { RdvUrbGlobalRolesPage } from "../../modules/roles/index.js";
import { RdvUrbUsers } from "../../modules/users/index.js";

import { RDV_URB_NAVIGATION } from "../config/RDV_URB_NAVIGATION.js";
import { RDV_URB_ROLES, rdvUrbCanAccess } from "../../core/permissions/RDV_URB_ROLES.js";

const modules = [...RDV_URB_NAVIGATION, { key: "administracion", label: "Administración" }];
function renderUsers(saved) {
  const modulesByRole = Object.fromEntries(Object.keys(RDV_URB_ROLES).map(code => {
    const role = { code, modules: saved?.[code] };
    const labels = modules.filter(item => rdvUrbCanAccess(role, item.key)).map(item => item.label);
    return [code, saved ? labels.join(", ") || "Sin módulos habilitados" : "Permisos pendientes de consulta"];
  }));
  return <RdvUrbUsers modulesByRole={modulesByRole}/>;
}

export default function RdvUrbAdministrationPage() {
  return <RdvUrbGlobalRolesPage modules={modules} renderUsers={renderUsers}/>;
}
