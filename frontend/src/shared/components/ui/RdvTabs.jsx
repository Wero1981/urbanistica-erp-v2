/**
 * Navegación genérica mediante pestañas.
 *
 * Proporciona navegación accesible mediante teclado,
 * administración del foco y selección de secciones.
 *
 * @module shared/components/ui/RdvTabs
 */

import { useRef } from "react";

/**
 * Renderiza un conjunto de pestañas accesibles.
 *
 * @param {Object} props
 * @param {Array} props.items
 * @param {string} props.value
 * @param {Function} props.onChange
 */
export default function RdvTabs({
  items,
  value,
  onChange,
}) {
  /**
   * Referencias a los botones de las pestañas.
   */
  const tabRefs = useRef(new Map());

  /**
   * Pestañas disponibles para navegación.
   */
  const enabledItems = items.filter(
    (item) => !item.disabled,
  );

  /**
   * Determinar la pestaña que recibe el foco inicial.
   */
  const focusableKey = enabledItems.some(
    (item) => item.key === value,
  )
    ? value
    : enabledItems[0]?.key;

  /**
   * Almacenar o eliminar la referencia de una pestaña.
   */
  function registerTab(key, element) {
    if (element) {
      tabRefs.current.set(key, element);
    } else {
      tabRefs.current.delete(key);
    }
  }

  /**
   * Colocar el foco sobre una pestaña.
   */
  function focusTab(key) {
    tabRefs.current.get(key)?.focus();
  }

  /**
   * Procesar la navegación local mediante teclado.
   */
  function handleKeyDown(event, currentKey) {
    /**
     * No interceptar combinaciones globales.
     */
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    if (enabledItems.length === 0) {
      return;
    }

    const currentIndex = enabledItems.findIndex(
      (item) => item.key === currentKey,
    );

    if (currentIndex === -1) {
      return;
    }

    let nextIndex;

    switch (event.key) {
      case "ArrowRight":
        nextIndex =
          (currentIndex + 1) %
          enabledItems.length;
        break;

      case "ArrowLeft":
        nextIndex =
          (
            currentIndex - 1 +
            enabledItems.length
          ) % enabledItems.length;
        break;

      case "Home":
        nextIndex = 0;
        break;

      case "End":
        nextIndex = enabledItems.length - 1;
        break;

      default:
        return;
    }

    event.preventDefault();

    focusTab(enabledItems[nextIndex].key);
  }

  return (
    <nav aria-label="Secciones del formulario">
      <div
        role="tablist"
        aria-label="Secciones de edición"
        aria-orientation="horizontal"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {items.map((item) => {
          const active = item.key === value;

          /**
           * Obtener el acceso rápido únicamente
           * cuando la pestaña está habilitada.
           */
          const shortcutLabel = item.disabled
            ? undefined
            : item.shortcutLabel;

          /**
           * Determinar si debe mostrarse
           * el indicador visual.
           */
          const showShortcutHint = Boolean(
            shortcutLabel &&
            item.showShortcutHint,
          );

          return (
            <button
              key={item.key}
              ref={(element) =>
                registerTab(item.key, element)
              }
              id={`tab-${item.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${item.key}`}
              aria-keyshortcuts={shortcutLabel}
              tabIndex={
                item.key === focusableKey
                  ? 0
                  : -1
              }
              disabled={item.disabled}
              onClick={() => onChange(item.key)}
              onKeyDown={(event) =>
                handleKeyDown(event, item.key)
              }
              title={
                shortcutLabel
                  ? `${item.label} (${shortcutLabel})`
                  : undefined
              }
              className={[
                "relative",
                "rounded-lg px-4 py-2",
                "text-sm font-medium transition",
                "focus-visible:outline-2",
                "focus-visible:outline-offset-2",
                "focus-visible:outline-slate-500",

                active
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100",

                item.disabled
                  ? "cursor-not-allowed opacity-40"
                  : "",
              ].join(" ")}
            >
              <span>{item.label}</span>

              {showShortcutHint && (
                <kbd
                  aria-hidden="true"
                  className={[
                    "pointer-events-none",
                    "absolute -right-1 -top-2",
                    "z-20",
                    "inline-flex items-center",
                    "justify-center",
                    "min-w-5 h-5",
                    "rounded",
                    "border border-slate-600",
                    "bg-slate-900 text-white",
                    "px-1",
                    "text-[10px]",
                    "font-semibold",
                    "shadow-sm",
                  ].join(" ")}
                >
                  {shortcutLabel.replace(
                    /^Alt\+/i,
                    "",
                  )}
                </kbd>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
