import { AlertTriangle, ArrowLeft, FileQuestion, KeyRound, LogOut, ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useRdvUrbAuth } from "../../core/auth/hooks/useRdvUrbAuth.js";
import { RDV_URB_ROLES, rdvUrbCanAccess } from "../../core/permissions/RDV_URB_ROLES.js";
import { useRdvUrbCompany } from "../../modules/companies/index.js";
import RdvButton from "../../shared/components/ui/RdvButton.jsx";
import { RDV_URB_NAVIGATION } from "../config/RDV_URB_NAVIGATION.js";
import useRdvUrbLogout from "../hooks/useRdvUrbLogout.js";

const messages = {
  400: [AlertTriangle, "Solicitud inválida", "Revise la dirección y los datos de la solicitud."],
  401: [KeyRound, "Sesión finalizada", "Su sesión ya no es válida. Inicie sesión nuevamente."],
  403: [ShieldAlert, "Acceso denegado", "Su rol no permite esta operación. Si requiere acceso, contacte al administrador."],
  404: [FileQuestion, "Página no encontrada", "La dirección solicitada no existe o ha cambiado."],
};

export default function RdvUrbAccessPage({ status, attempts, section, reason }) {
  const { user, role, dismissExpiry } = useRdvUrbAuth();
  const company = useRdvUrbCompany();
  const navigate = useNavigate();
  const { loggingOut, handleLogout } = useRdvUrbLogout();
  const [Icon, title, explanation] = messages[status];
  const first = user && RDV_URB_NAVIGATION.find(item => rdvUrbCanAccess(user.role, item.key));
  const home = company?.activeCompany && first ? `/${first.key}` : "/seleccionar-empresa";
  const preventive = reason === "preventive_logout";
  const detail = preventive
    ? "Por seguridad, cerramos su sesión tras tres intentos de acceso restringido en cinco minutos. Inicie sesión nuevamente."
    : reason === "expired" ? "Su sesión venció. Inicie sesión nuevamente." : explanation;

  return <main className="grid min-h-dvh place-items-center bg-background p-4 text-text">
    <section aria-labelledby="access-title" className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-surface">
      <div className="bg-sidebar px-6 py-3 text-sm font-semibold text-text-inverse">Urbanística ERP V2</div>
      <div className="space-y-5 p-6 text-center text-sm">
        <div className="mx-auto flex w-fit items-center gap-2 rounded-lg bg-primary-soft px-4 py-2 font-semibold text-primary">
          <Icon size={22} aria-hidden="true"/> {status}
        </div>
        <h1 id="access-title" className="text-xl font-semibold">{title}</h1>
        <p>{detail}</p>
        {status === 403 && user && <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-background p-3 text-left">
          <dt>Usuario</dt><dd className="break-all font-medium">{user.username}</dd>
          <dt>Rol</dt><dd>{RDV_URB_ROLES[role]}</dd>
          {section && <><dt>Sección</dt><dd>{section}</dd></>}
        </dl>}
        {attempts === 1 && <p role="status" className="text-text-muted">Primer intento registrado en los últimos cinco minutos.</p>}
        {attempts === 2 && <p role="alert" className="rounded-lg bg-warning-soft p-3 text-warning">
          Segundo intento registrado. Si acumula tres en cinco minutos, se cerrará su sesión.
        </p>}
        <div className="flex flex-wrap justify-center gap-2">
          {user ? <>
            <RdvButton onClick={() => navigate(home, { replace: true })}><ArrowLeft size={16}/>Volver al inicio</RdvButton>
            <RdvButton variant="secondary" title="Cerrar sesión" disabled={loggingOut} onClick={handleLogout}>
              <LogOut size={16}/>Cerrar sesión
            </RdvButton>
          </> : <RdvButton onClick={() => { dismissExpiry(); navigate("/login", { replace: true }); }}>
            <KeyRound size={16}/>Iniciar sesión
          </RdvButton>}
        </div>
      </div>
    </section>
  </main>;
}
