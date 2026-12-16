
/**
 * Layout principal del ERP inmobiliario.
 *
 * Administra la distribución del espacio de trabajo
 * y coordina los componentes de navegación.
 */

import { Outlet } from "react-router-dom";

import { useContext, useEffect } from "react";

import {
    RdvUrbShortcutContext,
} from "../../core/navigation/contexts/RdvUrbShortcutContext.js";

import RdvUrbSidebar from "../components/RdvUrbSidebar.jsx";
import RdvUrbTopbar from "../components/RdvUrbTopbar.jsx";

import useRdvUrbSidebar from "../hooks/useRdvUrbSidebar.js";

import RdvUrbShortcutProvider from
    "../../core/navigation/providers/RdvUrbShortcutProvider.jsx";

/**
 * Espacio de trabajo de la empresa activa.
 */
function RdvUrbWorkspaceLayout() {

    // Estado y acciones del menú lateral.
    const {
        isCollapsed,
        isMobileOpen,
        isExpanded,
        toggleSidebar,
        handleMouseEnter,
        handleMouseLeave,
        openMobileSidebar,
        closeMobileSidebar,
    } = useRdvUrbSidebar();


    // Obtener el gestor global de atajos.
    const { registerShortcut } = useContext(
        RdvUrbShortcutContext
    );

    /**
     * Registrar el atajo de teclado del Sidebar.
     */
    useEffect(() => {
        return registerShortcut({
            id: "app.sidebar.toggle",
            keys: "Ctrl+B",
            description: "Contraer o expandir menú lateral",
            handler: toggleSidebar,
            allowInEditable: false,
        });
    }, [registerShortcut, toggleSidebar]);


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
                isOpen={isMobileOpen}
                isCollapsed={isCollapsed}
                isExpanded={isExpanded}
                onClose={closeMobileSidebar}
                onToggle={toggleSidebar}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
            />

            {/* Espacio de trabajo. */}
            <div
                className={`
                    min-h-screen
                    transition-[padding-left] duration-200 ease-in-out
                    ${isCollapsed ? "lg:pl-16" : "lg:pl-68"}
                `}
            >

                {/* Barra superior. */}
                <RdvUrbTopbar
                    onMenuClick={openMobileSidebar}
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
 * Layout principal con el proveedor global de atajos.
 */
export default function RdvUrbAppLayout() {
    return (
        <RdvUrbShortcutProvider>
            <RdvUrbWorkspaceLayout />
        </RdvUrbShortcutProvider>
    );
}
