/**
 * Configuración y navegación de pestañas empresariales.
 *
 * Integra los accesos rápidos de teclado con las
 * secciones del módulo de datos empresariales.
 *
 * @module modules/companies/components/data/RdvUrbCompanyDataTabs
 */

import RdvUrbBottomTabs from "../../../../shared/components/workspace/RdvUrbBottomTabs.jsx";

import {
  useRdvUrbSectionShortcuts,
} from "../../../../core/navigation/hooks/useRdvUrbSectionShortcuts.js";

import {
  RDV_URB_COMPANY_DATA_TABS,
} from "../../config/RDV_URB_COMPANY_DATA_TABS.js";

/**
 * Renderiza las pestañas del módulo Datos.
 *
 * @param {Object} props
 * @param {string} props.value
 * @param {Function} props.onChange
 */
export default function RdvUrbCompanyDataTabs({
  value,
  onChange,
}) {
  /**
   * Registrar los accesos rápidos y obtener
   * los indicadores de navegación.
   */
  const tabs = useRdvUrbSectionShortcuts({
    id: "companies.data",
    items: RDV_URB_COMPANY_DATA_TABS,
    onChange,
  });

  return (
    <RdvUrbBottomTabs
      items={tabs}
      value={value}
      onChange={onChange}
    />
  );
}
