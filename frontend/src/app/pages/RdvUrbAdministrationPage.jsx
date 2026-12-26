import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useRdvUrbCompany } from "../../modules/companies/index.js";
import { RdvUrbGlobalRolesPage } from "../../modules/roles/index.js";
import { RdvUrbUsers } from "../../modules/users/index.js";
import RdvUrbPageHeader from "../../shared/components/workspace/RdvUrbPageHeader.jsx";
import RdvUrbWorkspace from "../../shared/components/workspace/RdvUrbWorkspace.jsx";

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
  const { activeCompany } = useRdvUrbCompany();
  return <main id="main-content">
    <RdvUrbWorkspace>
      <RdvUrbPageHeader title="Administración" description="Acceso global a todas las empresas"
        actions={<Link className="flex items-center gap-1 text-primary" to={activeCompany ? "/datos" : "/seleccionar-empresa"}>
          <ArrowLeft size={16}/>{activeCompany ? "Volver a Datos" : "Seleccionar empresa"}
        </Link>}/>
      <div className="rdv-urb-compact relative min-h-0 flex-1 overflow-y-auto bg-background">
        <div className="mx-auto max-w-400 space-y-4 p-3 sm:p-5">
          <RdvUrbGlobalRolesPage modules={modules} renderUsers={renderUsers}/>
        </div>
      </div>
    </RdvUrbWorkspace>
  </main>;
}
