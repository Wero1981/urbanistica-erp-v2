/**
 * Administra los accesos directos a las secciones
 * de una pantalla mediante el teclado.
 *
 * Permite registrar hasta nueve secciones y administrar
 * la visibilidad de sus indicadores de teclado.
 *
 * @module core/navigation/hooks/useRdvUrbSectionShortcuts
 */

import { useContext, useEffect } from "react";

import {
    RdvUrbShortcutContext,
} from "../contexts/RdvUrbShortcutContext.js";

import {
    RDV_URB_SHORTCUT_KEYS,
} from "../constants/RDV_URB_SHORTCUT_KEYS.js";

import {
    RDV_URB_SHORTCUT_PRIORITIES,
} from "../constants/RDV_URB_SHORTCUT_PRIORITIES.js";

/**
 * Registra los accesos rápidos de un grupo de secciones.
 *
 * @param {Object} options
 * @param {string} options.id
 * @param {Array} options.items
 * @param {Function} options.onChange
 * @param {boolean} [options.enabled=true]
 * @returns {Array<Object>}
 */
export function useRdvUrbSectionShortcuts({
    id,
    items,
    onChange,
    enabled = true,
}) {
    /**
     * Obtener el contexto global de navegación.
     */
    const context = useContext(RdvUrbShortcutContext);

    if (!context) {
        throw new Error(
            "useRdvUrbSectionShortcuts requiere RdvUrbShortcutProvider.",
        );
    }

    /**
     * Obtener el registro de atajos y el estado
     * global de visibilidad de los indicadores.
     */
    const {
        registerShortcut,
        showShortcutHints,
    } = context;

    /**
     * Registrar los accesos rápidos de las secciones.
     */
    useEffect(() => {
        if (!enabled) {
            return;
        }

        /**
         * Registrar únicamente las primeras nueve secciones.
         */
        const unregisterShortcuts = items
            .slice(0, 9)
            .map((item, index) => {
                const keys =
                    RDV_URB_SHORTCUT_KEYS[`SECTION_${index + 1}`];

                return registerShortcut({
                    id: `${id}.section.${item.key}`,
                    keys,
                    description: `Ir a ${item.label}`,
                    priority: RDV_URB_SHORTCUT_PRIORITIES.SECTION,
                    enabled: !item.disabled,
                    allowInEditable: true,
                    handler: () => onChange(item.key),
                });
            });

        /**
         * Eliminar todos los atajos cuando cambien las
         * secciones o se desmonte la pantalla.
         */
        return () => {
            unregisterShortcuts.forEach((unregister) => {
                unregister();
            });
        };
    }, [
        id,
        items,
        onChange,
        enabled,
        registerShortcut,
    ]);

    /**
     * Agregar información visual de los atajos
     * sin modificar los elementos originales.
     */
    return items.map((item, index) => {
        /**
         * Determinar si la sección dispone de
         * un acceso rápido habilitado.
         */
        const hasShortcut =
            enabled &&
            index < 9 &&
            !item.disabled;

        return {
            ...item,

            /**
             * Combinación de teclado asignada.
             */
            shortcutLabel: hasShortcut
                ? RDV_URB_SHORTCUT_KEYS[`SECTION_${index + 1}`]
                : undefined,

            /**
             * Mostrar el indicador únicamente cuando
             * el gestor global lo autorice.
             */
            showShortcutHint:
                hasShortcut && Boolean(showShortcutHints),
        };
    });
}
