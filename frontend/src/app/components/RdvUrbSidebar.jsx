
/**
 * Menú lateral principal de Urbanística ERP V2.
 *
 * Presenta los módulos disponibles según el rol global
 * y los organiza por espacio de trabajo y administración.
 *
 * @module app/components/RdvUrbSidebar
 */

import { NavLink } from "react-router-dom";

import {
    Building2,
    X,
    PanelLeftClose,
    PanelLeftOpen,
} from "lucide-react";

import { RDV_URB_NAVIGATION } from "../config/RDV_URB_NAVIGATION.js";
import { rdvUrbCanAccess } from "../../core/permissions/RDV_URB_ROLES.js";
import { useRdvUrbAuth } from "../../core/auth/hooks/useRdvUrbAuth.js";

/**
 * Renderiza un grupo de navegación.
 *
 * @param {Object} props
 * @param {string} props.title - Título del grupo.
 * @param {Array<Object>} props.items - Módulos disponibles.
 * @param {Function} props.onClose - Cierra el menú móvil.
 * @param {boolean} props.isCollapsed - Estado visual contraído.
 *
 * @returns {import("react").JSX.Element|null}
 */
function RdvUrbNavigationGroup({
    title,
    items,
    onClose,
    isCollapsed,
}) {
    if (!items.length) return null;

    return (
        <div className="mb-6">

            {/* Título del grupo. */}
            <p
                className={`
                    px-3 py-3 text-xs font-semibold
                    text-border
                    ${isCollapsed ? "lg:hidden" : ""}
                `}
            >
                {title}
            </p>

            {/* Opciones de navegación. */}
            <div className="space-y-1">

                {items.map(({ key, label, icon: Icon }) => (
                    <NavLink
                        key={key}
                        to={`/${key}`}
                        onClick={onClose}
                        title={isCollapsed ? label : undefined}
                        aria-label={label}
                        className={({ isActive }) =>
                            [
                                "flex items-center gap-3",
                                "rounded-lg px-3 py-2.5",
                                "text-sm font-medium",
                                "transition-colors",

                                isCollapsed
                                    ? "lg:justify-center lg:px-0"
                                    : "",

                                isActive
                                    ? "bg-primary text-white font-semibold inset-ring-1 inset-ring-white/25"
                                    : "text-primary-soft hover:bg-white/10 hover:text-white",
                            ].join(" ")
                        }
                    >
                        <Icon
                            size={19}
                            className="shrink-0"
                        />

                        <span
                            className={`
                                whitespace-nowrap
                                ${isCollapsed ? "lg:hidden" : ""}
                            `}
                        >
                            {label}
                        </span>

                    </NavLink>
                ))}

            </div>
        </div>
    );
}

/**
 * Renderiza el menú lateral del ERP.
 *
 * @param {Object} props
 * @param {boolean} props.isOpen - Apertura en móviles.
 * @param {boolean} props.isCollapsed - Contracción permanente.
 * @param {boolean} props.isExpanded - Expansión visual.
 * @param {Function} props.onClose - Cierra el menú móvil.
 * @param {Function} props.onToggle - Alterna la contracción.
 * @param {Function} props.onMouseEnter - Entrada del mouse.
 * @param {Function} props.onMouseLeave - Salida del mouse.
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbSidebar({
    isOpen,
    isCollapsed,
    isExpanded,
    onClose,
    onToggle,
    onMouseEnter,
    onMouseLeave,
}) {
    const { user } = useRdvUrbAuth();

    // Filtrar módulos disponibles según el rol.
    const accessibleModules = RDV_URB_NAVIGATION.filter(
        (item) => rdvUrbCanAccess(user.role, item.key)
    );

    return (
        <>

            {/* Fondo oscuro para dispositivos móviles. */}
            {isOpen && (
                <button
                    type="button"
                    aria-label="Cerrar menú"
                    onClick={onClose}
                    className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                />
            )}

            {/* Contenedor principal del Sidebar. */}
            <aside
                aria-label="Navegación principal"
                onMouseEnter={onMouseEnter}
                onMouseLeave={onMouseLeave}
                className={`
                    fixed inset-y-0 left-0 z-50
                    flex w-68 flex-col
                    bg-sidebar text-text-inverse
                    overflow-hidden
                    transition-[width,transform]
                    duration-200 ease-in-out

                    ${isExpanded ? "lg:w-68" : "lg:w-16"}

                    ${isCollapsed && isExpanded
                        ? "lg:shadow-sm"
                        : ""}

                    ${isOpen
                        ? "translate-x-0"
                        : "-translate-x-full invisible lg:visible"}

                    lg:translate-x-0
                `}
            >

                {/* Encabezado. */}
                <div
                    className={`
                        flex h-topbar shrink-0 items-center gap-3
                        border-b border-white/15 px-4

                        ${!isExpanded
                            ? "lg:justify-center lg:px-0"
                            : ""}
                    `}
                >

                    {/* Logotipo. */}
                    <Building2
                        size={30}
                        className={`
                            shrink-0 text-primary-soft
                            ${!isExpanded ? "lg:hidden" : ""}
                        `}
                    />

                    {/* Nombre de la aplicación. */}
                    <div
                        className={`
                            whitespace-nowrap
                            ${!isExpanded ? "lg:hidden" : ""}
                        `}
                    >
                        <h2 className="font-bold">
                            Urbanística
                        </h2>

                        <p className="text-xs text-border">
                            ERP INMOBILIARIO · V2
                        </p>
                    </div>

                       {/* Control del Sidebar en escritorio. */}
                    <button
                        type="button"
                        onClick={onToggle}
                        aria-expanded={isExpanded}
                        aria-label={
                            isCollapsed
                                ? "Fijar menú expandido"
                                : "Contraer menú"
                        }
                        title={
                            isCollapsed
                                ? "Fijar menú expandido (Ctrl+B)"
                                : "Contraer menú (Ctrl+B)"
                        }
                        className={`
                            hidden shrink-0 rounded-lg p-2
                            text-primary-soft hover:bg-white/10 hover:text-white
                            lg:flex
                            ${isExpanded ? "ml-auto" : ""}
                        `}
                    >
                        {isCollapsed
                            ? <PanelLeftOpen size={20} />
                            : <PanelLeftClose size={20} />
                        }
                    </button>

                    {/* Cerrar Sidebar en dispositivos móviles. */}
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar menú"
                        className="ml-auto lg:hidden"
                    >
                        <X size={20} />
                    </button>

                </div>

                {/* Navegación principal. */}
                <nav
                    className={`
                        flex-1 overflow-y-auto overflow-x-hidden p-3
                        ${!isExpanded ? "lg:p-2" : ""}
                    `}
                >
                    <RdvUrbNavigationGroup
                        title="ESPACIO DE TRABAJO"
                        items={accessibleModules}
                        onClose={onClose}
                        isCollapsed={!isExpanded}
                    />
                </nav>

                {/* Pie del Sidebar. */}
                <p
                    className={`
                        border-t border-white/15 p-4
                        whitespace-nowrap
                        text-xs text-border
                        ${!isExpanded ? "lg:hidden" : ""}
                    `}
                >
                    Gestión inmobiliaria
                </p>

            </aside>
        </>
    );
}
