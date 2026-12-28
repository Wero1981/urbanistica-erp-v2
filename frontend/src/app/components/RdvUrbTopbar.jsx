import useRdvUrbGlobalNavigation from "../hooks/useRdvUrbGlobalNavigation.js";
/**
 * Barra superior del ERP inmobiliario.
 */

import { RDV_URB_ROLES, rdvUrbCanAccess } from "../../core/permissions/RDV_URB_ROLES.js";
import { RdvUrbNotificationBell } from "../../modules/notifications/index.js";
import useRdvUrbLogout from "../hooks/useRdvUrbLogout.js";
import { NavLink } from "react-router-dom";

import {
  LogOut,
  Menu,
  Settings,
  UserRound,
} from "lucide-react";

import { useRdvUrbAuth } from "../../core/auth/hooks/useRdvUrbAuth.js";
import { RdvUrbCompanySwitcher } from "../../modules/companies/index.js";

export default function RdvUrbTopbar({ onMenuClick }) {

  const { alertState, adminState } = useRdvUrbGlobalNavigation();

  const { user, role } = useRdvUrbAuth();

  const { loggingOut, handleLogout } = useRdvUrbLogout();

  return (
    <header className="sticky top-0 z-30 flex h-topbar items-center justify-between gap-4 border-b border-border bg-topbar px-3 lg:px-5">
    {onMenuClick ? (
      <div className="flex min-w-0 items-center gap-4">

        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Abrir menú"
          className="rounded-xl p-2 text-text hover:bg-surface-muted lg:hidden"
        >
          <Menu size={22} />
        </button>

        <RdvUrbCompanySwitcher />

      </div>
    ) : (
      <span className="truncate text-sm font-semibold text-text">
        Urbanística ERP V2
      </span>
    )}

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <RdvUrbNotificationBell state={alertState}/>
        {rdvUrbCanAccess(role, "administracion") && (
          <NavLink to="/administracion" state={adminState} aria-label="Administración" title="Administración"
            className="inline-flex items-center gap-2 rounded-lg p-2 text-sm font-semibold text-primary hover:bg-primary-soft aria-[current=page]:bg-primary-soft">
            <Settings size={18} aria-hidden="true"/>
            <span className="hidden md:inline">Administración</span>
          </NavLink>
        )}
        <div className="hidden text-right sm:block">
          <p className="max-w-52 truncate text-sm font-semibold text-text">
            {user?.full_name ||
              [user?.first_name, user?.last_name]
                .filter(Boolean)
                .join(" ") ||
              user?.username}
          </p>

          <p className="text-xs text-text-muted">
            {RDV_URB_ROLES[role]}
          </p>
        </div>

        <div className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-primary">
          <UserRound size={19} />
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="rounded-xl p-2.5 text-text-muted transition hover:bg-danger-soft hover:text-danger"
        >
          <LogOut size={19} />
        </button>
      </div>
    </header>
  );
}