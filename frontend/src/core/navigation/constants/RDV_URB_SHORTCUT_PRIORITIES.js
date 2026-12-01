/**
 * Prioridades del sistema global de atajos.
 *
 * Una acción con mayor prioridad tiene preferencia
 * sobre otra con la misma combinación de teclado.
 */

export const RDV_URB_SHORTCUT_PRIORITIES = Object.freeze({
    GLOBAL: 10,
    WORKSPACE: 20,
    MODULE: 30,
    SECTION: 40,
    FORM: 50,
    PANEL: 60,
    MODAL: 70,
});
