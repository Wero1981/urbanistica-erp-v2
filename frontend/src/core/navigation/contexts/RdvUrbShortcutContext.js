/**
 * Contexto global del sistema de atajos de teclado.
 *
 * Permite compartir el gestor de atajos entre los
 * componentes y módulos de Urbanística ERP.
 *
 * @module core/navigation/contexts/RdvUrbShortcutContext
 */

import { createContext } from "react";

/**
 * Contexto compartido para el registro y administración
 * de atajos de teclado.
 *
 * El valor será proporcionado por RdvUrbShortcutProvider.
 */
export const RdvUrbShortcutContext = createContext(null);

RdvUrbShortcutContext.displayName = "RdvUrbShortcutContext";
