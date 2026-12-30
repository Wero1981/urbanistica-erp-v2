import { ArrowLeft, LibraryBig, BellRing, ClipboardList, Settings, Users } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import RdvUrbWorkspace from "../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbPageHeader from "../../shared/components/workspace/RdvUrbPageHeader.jsx";
import useRdvUrbGlobalNavigation from "../hooks/useRdvUrbGlobalNavigation.js";

const sections = [
  ["/administracion", "Usuarios y roles", Users],
  ["/administracion/catalogos", "Catálogos", LibraryBig],
  ["/administracion/alertas", "Configuración de alertas", BellRing],
  ["/administracion/auditoria", "Auditoría", ClipboardList],
  ["/administracion/sistema", "Configuración del sistema", Settings],
];

export default function RdvUrbAdministrationLayout() {
  const { adminState, back } = useRdvUrbGlobalNavigation();
  return <main id="main-content">
    <RdvUrbWorkspace contrast>
      <RdvUrbPageHeader title="Administración" description="Configuración global del sistema"
        actions={<Link className="flex items-center gap-2" to={back.to} state={back.state}>
          <ArrowLeft size={16}/>{back.label}
        </Link>}/>
      <nav aria-label="Secciones de Administración" className="mx-[var(--rdv-gutter)] mb-3 flex shrink-0 flex-wrap gap-x-3 border-b border-border">
        {sections.map(([to, label, Icon]) => <NavLink key={to} end to={to} state={adminState}
          className="inline-flex items-center gap-2 border-b-2 border-transparent px-2 py-2 text-sm text-text-muted aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary">
          <Icon size={17}/>{label}
        </NavLink>)}
      </nav>
      <div className="rdv-urb-compact relative min-h-0 flex-1 space-y-3 overflow-y-auto">
        <Outlet/>
      </div>
    </RdvUrbWorkspace>
  </main>;
}
