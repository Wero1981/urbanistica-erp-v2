/**
 * Utilidades del sistema global de teclado de Urbanística ERP.
 *
 * Orientado principalmente a Windows, conservando
 * compatibilidad con otros sistemas operativos.
 */

const RDV_URB_KEY_ALIASES = Object.freeze({
    control: "ctrl",
    escape: "esc",
    arrowleft: "left",
    arrowright: "right",
    arrowup: "up",
    arrowdown: "down",
    " ": "space",
    spacebar: "space",
    return: "enter",
    del: "delete",
    "+": "plus",
});

/**
 * Orden estándar de las teclas modificadoras.
 */
const RDV_URB_MODIFIER_ORDER = [
    "ctrl",
    "alt",
    "shift",
    "meta",
];

/**
 * Normaliza el nombre de una tecla.
 *
 * @param {string} key
 * @returns {string}
 */
export function rdvUrbNormalizeKey(key) {
    const normalized = String(key ?? "").toLowerCase();

    return RDV_URB_KEY_ALIASES[normalized] ?? normalized;
}

/**
 * Normaliza una combinación de teclado.
 *
 * Ejemplo:
 * Shift+Ctrl+Enter -> ctrl+shift+enter
 *
 * @param {string} shortcut
 * @returns {string}
 */
export function rdvUrbNormalizeShortcut(shortcut) {
    const keys = String(shortcut ?? "")
        .split("+")
        .map((key) => rdvUrbNormalizeKey(key.trim()))
        .filter(Boolean);

    const modifiers = RDV_URB_MODIFIER_ORDER.filter(
        (modifier) => keys.includes(modifier),
    );

    const mainKeys = keys.filter(
        (key) => !RDV_URB_MODIFIER_ORDER.includes(key),
    );

    if (mainKeys.length !== 1) {
        return "";
    }

    return [...modifiers, ...mainKeys].join("+");
}

/**
 * Obtiene la combinación correspondiente a un evento.
 *
 * @param {KeyboardEvent} event
 * @returns {string}
 */
export function rdvUrbGetEventShortcut(event) {
    const keys = [];

    if (event.ctrlKey) keys.push("ctrl");
    if (event.altKey) keys.push("alt");
    if (event.shiftKey) keys.push("shift");
    if (event.metaKey) keys.push("meta");

    const key = rdvUrbNormalizeKey(event.key);

    // Ignorar eventos sin una tecla principal.
    if (
        !key ||
        RDV_URB_MODIFIER_ORDER.includes(key) ||
        key === "altgraph" ||
        key === "unidentified" ||
        key === "dead" ||
        key === "process"
    ) {
        return "";
    }

    keys.push(key);

    return keys.join("+");
}

/**
 * Determina si el evento procede de un campo editable.
 *
 * @param {EventTarget} target
 * @returns {boolean}
 */
export function rdvUrbIsEditableTarget(target) {
    if (!(target instanceof Element)) {
        return false;
    }

    if (target instanceof HTMLElement && target.isContentEditable) {
        return true;
    }

    return Boolean(
        target.closest(
            'input, textarea, select, [role="textbox"], [role="combobox"]',
        ),
    );
}

/**
 * Detecta el uso de AltGr.
 *
 * Es importante para los teclados en español,
 * especialmente en Windows.
 *
 * @param {KeyboardEvent} event
 * @returns {boolean}
 */
export function rdvUrbIsAltGraph(event) {
    return (
        event.key === "AltGraph" ||
        event.getModifierState?.("AltGraph") === true
    );
}

/**
 * Determina si un evento debe ser ignorado por
 * el gestor global de atajos.
 *
 * @param {KeyboardEvent} event
 * @returns {boolean}
 */
export function rdvUrbShouldIgnoreKeyboardEvent(event) {
    return Boolean(
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        rdvUrbIsAltGraph(event),
    );
}
