/**
 * Proveedor global de atajos de teclado de Urbanística ERP.
 *
 * Centraliza el registro, resolución y ejecución de acciones
 * mediante combinaciones de teclado.
 *
 * Administra la visibilidad de los indicadores de teclado.
 *
 * @module core/navigation/providers/RdvUrbShortcutProvider
 */

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import {
    RdvUrbShortcutContext,
} from "../contexts/RdvUrbShortcutContext.js";

import {
    rdvUrbNormalizeShortcut,
    rdvUrbGetEventShortcut,
    rdvUrbIsEditableTarget,
    rdvUrbShouldIgnoreKeyboardEvent,
    rdvUrbIsAltGraph,
} from "../utils/rdvUrbKeyboard.js";

/**
 * Proporciona el sistema global de atajos.
 */
export default function RdvUrbShortcutProvider({ children }) {
    /**
     * Registro interno de atajos.
     */
    const shortcutsRef = useRef(new Map());

    /**
     * Visibilidad global de los indicadores.
     */
    const [showShortcutHints, setShowShortcutHints] =
        useState(false);

    /**
     * Registra una acción de teclado.
     *
     * @returns {Function} Función para eliminar el registro.
     */
    const registerShortcut = useCallback((shortcut) => {
        const {
            id,
            keys,
            description = "",
            handler,
            enabled = true,
            allowInEditable = false,
            priority = 0,
        } = shortcut;

        const normalizedKeys =
            rdvUrbNormalizeShortcut(keys);

        if (
            !id ||
            !normalizedKeys ||
            typeof handler !== "function" ||
            !Number.isFinite(priority)
        ) {
            console.warn(
                "[Urbanística] Registro de atajo inválido:",
                id,
            );

            return () => { };
        }

        const registrationId = Symbol(id);

        shortcutsRef.current.set(registrationId, {
            id,
            keys: normalizedKeys,
            description,
            handler,
            enabled,
            allowInEditable,
            priority,
        });

        return () => {
            shortcutsRef.current.delete(registrationId);
        };
    }, []);

    /**
     * Obtiene los atajos sin exponer sus manejadores.
     */
    const getShortcuts = useCallback(() => {
        return Array.from(
            shortcutsRef.current.values(),
            (shortcut) => ({
                id: shortcut.id,
                keys: shortcut.keys,
                description: shortcut.description,
                enabled: shortcut.enabled,
                priority: shortcut.priority,
                allowInEditable: shortcut.allowInEditable,
            }),
        );
    }, []);

    /**
     * Administración centralizada del teclado.
     */
    useEffect(() => {
        /**
         * Detecta la pulsación de Alt para mostrar
         * los indicadores antes de procesar los atajos.
         */
        function handleHintKeyDown(event) {
            if (
                rdvUrbIsAltGraph(event) ||
                event.isComposing
            ) {
                setShowShortcutHints(false);
                return;
            }

            if (
                event.key === "Alt" &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.shiftKey
            ) {
                setShowShortcutHints(true);
            }
        }

        /**
         * Procesa las combinaciones registradas.
         */
        function handleKeyDown(event) {
            if (rdvUrbShouldIgnoreKeyboardEvent(event)) {
                return;
            }

            const keys = rdvUrbGetEventShortcut(event);

            if (!keys) {
                return;
            }

            const isEditable = rdvUrbIsEditableTarget(
                event.target,
            );

            /**
             * Obtener los atajos disponibles.
             */
            const candidates = Array.from(
                shortcutsRef.current.values(),
            ).filter((shortcut) => {
                if (!shortcut.enabled) {
                    return false;
                }

                if (shortcut.keys !== keys) {
                    return false;
                }

                if (
                    isEditable &&
                    !shortcut.allowInEditable
                ) {
                    return false;
                }

                return true;
            });

            if (candidates.length === 0) {
                return;
            }

            /**
             * Resolver los atajos por prioridad.
             */
            candidates.sort(
                (first, second) =>
                    second.priority - first.priority,
            );

            const selectedShortcut = candidates[0];

            /**
             * Evitar ejecutar acciones ambiguas.
             */
            if (
                candidates.length > 1 &&
                candidates[1].priority ===
                selectedShortcut.priority
            ) {
                console.warn(
                    "[Urbanística] Conflicto de atajos:",
                    keys,
                    candidates.map(
                        (shortcut) => shortcut.id,
                    ),
                );

                return;
            }

            event.preventDefault();

            /**
             * Ejecutar la acción seleccionada.
             */
            try {
                Promise.resolve(
                    selectedShortcut.handler(event),
                ).catch((error) => {
                    console.error(
                        "[Urbanística] Error al ejecutar atajo:",
                        selectedShortcut.id,
                        error,
                    );
                });
            } catch (error) {
                console.error(
                    "[Urbanística] Error al ejecutar atajo:",
                    selectedShortcut.id,
                    error,
                );
            }
        }

        /**
         * Ocultar indicadores al liberar Alt.
         */
        function handleKeyUp(event) {
            if (
                event.key === "Alt" ||
                !event.altKey
            ) {
                setShowShortcutHints(false);
            }
        }

        /**
         * Ocultar indicadores al perder el foco.
         */
        function handleWindowBlur() {
            setShowShortcutHints(false);
        }

        /**
         * Ocultar indicadores al abandonar la pestaña.
         */
        function handleVisibilityChange() {
            if (document.hidden) {
                setShowShortcutHints(false);
            }
        }

        /**
         * Detectar indicadores en la fase de captura.
         */
        window.addEventListener(
            "keydown",
            handleHintKeyDown,
            true,
        );

        window.addEventListener(
            "keyup",
            handleKeyUp,
            true,
        );

        /**
         * Mantener la ejecución de acciones en la
         * fase normal de propagación.
         */
        window.addEventListener(
            "keydown",
            handleKeyDown,
        );

        window.addEventListener(
            "blur",
            handleWindowBlur,
        );

        document.addEventListener(
            "visibilitychange",
            handleVisibilityChange,
        );

        /**
         * Eliminar los listeners al desmontar.
         */
        return () => {
            window.removeEventListener(
                "keydown",
                handleHintKeyDown,
                true,
            );

            window.removeEventListener(
                "keyup",
                handleKeyUp,
                true,
            );

            window.removeEventListener(
                "keydown",
                handleKeyDown,
            );

            window.removeEventListener(
                "blur",
                handleWindowBlur,
            );

            document.removeEventListener(
                "visibilitychange",
                handleVisibilityChange,
            );
        };
    }, []);

    /**
     * Interfaz pública del gestor de atajos.
     */
    const contextValue = useMemo(
        () => ({
            registerShortcut,
            getShortcuts,
            showShortcutHints,
        }),
        [
            registerShortcut,
            getShortcuts,
            showShortcutHints,
        ],
    );

    return (
        <RdvUrbShortcutContext.Provider value={contextValue}>
            {children}
        </RdvUrbShortcutContext.Provider>
    );
}
