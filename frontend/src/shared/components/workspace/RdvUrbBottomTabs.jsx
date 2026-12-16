import { useRef } from "react";

/**
 * Renderiza un conjunto de pestañas accesibles.
 *
 * @param {Object} props
 * @param {Array} props.items
 * @param {string} props.value
 * @param {Function} props.onChange
 */
export default function RdvUrbBottomTabs({
  items,
  label = "Secciones",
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
    <nav aria-label={label} className="shrink-0">
      <div role="tablist" aria-label={label} className="rdv-urb-bottom-tabs">
        {items.map(({ key, label, icon: Icon, disabled, total, color, shortcutLabel }, index) => {
          const active = key === value;
          const shortcut = disabled ? undefined : shortcutLabel ?? `Alt+${index + 1}`;
          return (
            <button key={key} type="button" role="tab" id={`tab-${key}`}
              ref={element => registerTab(key, element)}
              aria-selected={active} aria-controls={`panel-${key}`}
              aria-keyshortcuts={shortcut} tabIndex={key === focusableKey ? 0 : -1}
              disabled={disabled} onClick={() => onChange(key)}
              onKeyDown={event => handleKeyDown(event, key)}
              className="rdv-urb-sheet-tab flex min-w-0 flex-wrap items-center gap-x-2 rounded border border-slate-400 bg-white text-left">
              {Icon && <Icon size={15} aria-hidden="true"/>}
              <span className="font-semibold">{label}</span>
              {shortcut && <kbd className="ml-auto text-[10px]">{shortcut}</kbd>}
              {total != null && <strong className={"ml-auto break-all tabular-nums "+(active?"text-white":color??"")}>{total}</strong>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
