/** Registra acciones y navegación en el gestor existente, sin listeners adicionales. */
import { useContext, useEffect } from "react";
import { RdvUrbShortcutContext } from "../contexts/RdvUrbShortcutContext.js";
import { RDV_URB_SHORTCUT_KEYS } from "../constants/RDV_URB_SHORTCUT_KEYS.js";
import { RDV_URB_SHORTCUT_PRIORITIES } from "../constants/RDV_URB_SHORTCUT_PRIORITIES.js";

export default function useRdvCaptureShortcuts({ scope = "capture", sections = [], onSection, onNew, onSave, onCancel, busy = false }) {
  const { registerShortcut } = useContext(RdvUrbShortcutContext);
  useEffect(() => {
    const actions = sections.map((section, index) => ({
      id: `section.${section.key}`, keys: RDV_URB_SHORTCUT_KEYS[`SECTION_${index + 1}`],
      description: `Ir a ${section.label}`, handler: () => onSection(section.key),
    }));
    for (const [id, keys, description, handler] of [
      ["new", RDV_URB_SHORTCUT_KEYS.CREATE, "Nuevo registro", onNew],
      ["save", RDV_URB_SHORTCUT_KEYS.SAVE, "Guardar registro", onSave],
      ["cancel", RDV_URB_SHORTCUT_KEYS.CANCEL, "Volver al listado", onCancel],
    ]) if (handler) actions.push({ id, keys, description, handler });
    const releases = actions.map((action) => registerShortcut({
      ...action, id: `${scope}.${action.id}`, enabled: !busy,
      allowInEditable: true, priority: RDV_URB_SHORTCUT_PRIORITIES.FORM,
    }));
    return () => releases.forEach((release) => release());
  }, [registerShortcut, scope, sections, onSection, onNew, onSave, onCancel, busy]);
}
