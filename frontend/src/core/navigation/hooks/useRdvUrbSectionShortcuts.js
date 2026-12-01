/**
 * Administra los accesos directos a las secciones
 * de una pantalla mediante el teclado.
 *
 * Permite registrar hasta nueve secciones.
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
 */
export function useRdvUrbSectionShortcuts({
    id,
    items,
    onChange,
    enabled = true,
}) {
    const context = useContext(RdvUrbShortcutContext);

    if (!context) {
        throw new Error(
            "useRdvUrbSectionShortcuts requiere RdvUrbShortcutProvider.",
        );
    }

    const {
        registerShortcut,
        showShortcutHints,
    } = context;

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
        const hasShortcut =
            enabled &&
            index < 9 &&
            !item.disabled;

        return {
            ...item,

            shortcutLabel: hasShortcut
                ? RDV_URB_SHORTCUT_KEYS[`SECTION_${index + 1}`]
                : undefined,

            showShortcutHint:
                hasShortcut && Boolean(showShortcutHints),
        };
    });
}
