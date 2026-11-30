/**
 *
 * Configuracion y navegacion de pestañas para empresariales
 *
 * @module modules/companies/components/data/RdvUrbCompanyDataTabs
 */
import RdvTabs from "../../../../shared/components/ui/RdvTabs.jsx";
import { RDV_URB_COMPANY_DATA_TABS } from "../../config/RDV_URB_COMPANY_DATA_TABS.js";
/**
 * Sección de pestañas para la ficha empresarial.
 *
 * @param {Object} props
 * @param {import("react").JSX.Element} props.children - Contenido de la pestaña activa.
 * @returns {import("react").JSX.Element}
 */


/**
 * Renderiza las pestañas del módulo Datos.
 *
 * @param {Object} props
 * @param {string} props.value - Pestaña seleccionada.
 * @param {(key: string) => void} props.onChange - Cambio de pestaña.
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbCompanyDataTabs({ value, onChange }) {
  return (
    <RdvTabs
      items={RDV_URB_COMPANY_DATA_TABS}
      value={value}
      onChange={onChange}
    />
  );
}
