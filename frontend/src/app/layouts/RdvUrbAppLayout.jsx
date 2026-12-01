/**
 * Layout principal del ERP inmobiliario.
 *
 * Proporciona la estructura visual compartida por los
 * módulos administrativos y el sistema global de navegación.
 */

import { useState } from "react";

import { Outlet } from "react-router-dom";

import RdvUrbSidebar from "../components/RdvUrbSidebar.jsx";
import RdvUrbTopbar from "../components/RdvUrbTopbar.jsx";

import RdvUrbShortcutProvider from
  "../../core/navigation/providers/RdvUrbShortcutProvider.jsx";

/**
 * Espacio de trabajo de la empresa activa.
 *
 * @returns {import("react").JSX.Element}
 */
function RdvUrbWorkspaceLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">

      {/* Acceso rápido al contenido principal. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:z-60 focus:bg-surface focus:p-4"
      >
        Ir al contenido
      </a>

      {/* Navegación principal. */}
      <RdvUrbSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Espacio de trabajo. */}
      <div className="min-h-screen lg:pl-68">

        {/* Barra superior. */}
        <RdvUrbTopbar
          onMenuClick={() => setSidebarOpen(true)}
        />

        {/* Contenido del módulo activo. */}
        <main
          id="main-content"
          className="mx-auto w-full max-w-400 px-5 py-7 sm:px-7 lg:px-10 lg:py-9"
        >
          <Outlet />
        </main>

      </div>
    </div>
  );
}

/**
 * Layout principal con las capacidades transversales
 * del espacio de trabajo.
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbAppLayout() {
  return (
    <RdvUrbShortcutProvider>
      <RdvUrbWorkspaceLayout />
    </RdvUrbShortcutProvider>
  );
}
