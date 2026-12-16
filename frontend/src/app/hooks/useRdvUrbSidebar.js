
/**
 * Administra el comportamiento del menú lateral.
 *
 * Controla la navegación móvil, la contracción permanente,
 * la expansión temporal y las preferencias del usuario.
 *
 * @module app/hooks/useRdvUrbSidebar
 */

import { useState, useEffect, useCallback } from "react";

// Clave para almacenar la preferencia del Sidebar.
const SIDEBAR_STORAGE_KEY = "rdv-urb-sidebar-collapsed";

export default function useRdvUrbSidebar() {

    // Recuperar la preferencia almacenada.
    const [isCollapsed, setIsCollapsed] = useState(() => {
        try {
            return localStorage.getItem(
                SIDEBAR_STORAGE_KEY
            ) === "true";
        } catch {
            return false;
        }
    });

    // Estado del menú móvil.
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    // Estado temporal del mouse.
    const [isHovered, setIsHovered] = useState(false);

    // Estado visual derivado.
    const isExpanded = !isCollapsed || isHovered;

    /**
     * Guarda la preferencia cuando cambia
     * el estado permanente del Sidebar.
     */
    useEffect(() => {
        try {
            localStorage.setItem(
                SIDEBAR_STORAGE_KEY,
                String(isCollapsed)
            );
        } catch (error) {
            console.warn(
                "No se pudo guardar el estado del Sidebar.",
                error
            );
        }
    }, [isCollapsed]);

    /**
     * Alterna el estado permanente del Sidebar.
     */
    const toggleSidebar = useCallback(() => {
        setIsCollapsed(previous => !previous);
        setIsHovered(false);
    }, []);

    /**
     * Expande temporalmente el Sidebar.
     */
    function handleMouseEnter() {
        setIsHovered(true);
    }

    /**
     * Finaliza la expansión temporal.
     */
    function handleMouseLeave() {
        setIsHovered(false);
    }

    /**
     * Abre el menú móvil.
     */
    function openMobileSidebar() {
        setIsMobileOpen(true);
    }

    /**
     * Cierra el menú móvil.
     */
    function closeMobileSidebar() {
        setIsMobileOpen(false);
    }

    return {
        isCollapsed,
        isMobileOpen,
        isHovered,
        isExpanded,
        toggleSidebar,
        handleMouseEnter,
        handleMouseLeave,
        openMobileSidebar,
        closeMobileSidebar,
    };
}
