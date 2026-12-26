import { Building2 } from "lucide-react";
import RdvSectionHeading from "../../../../../shared/components/ui/RdvSectionHeading.jsx";
/**
 * Vista de consulta de información general empresarial.
 *
 * @module modules/companies/components/data/views/RdvUrbCompanyGeneralView
 */

import RdvDataField from "../../../../../shared/components/ui/RdvDataField.jsx";

/**
 * Presenta los datos generales de una empresa.
 *
 * @param {Object} props
 * @param {Object} props.company - Información empresarial.
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbCompanyGeneralView({ company }) {
  const companyType =
    company.company_type === "fisica"
      ? "Persona física"
      : "Persona moral";

  return (
    <section className="border-b border-border p-3">
      <RdvSectionHeading icon={Building2} shortcut="Alt+1">Información general y fiscal</RdvSectionHeading>

      <dl className="rdv-urb-grid mt-2">
        <RdvDataField
          label="Razón social o nombre completo"
          value={company.name}
        />

        <RdvDataField
          label="Tipo de contribuyente"
          value={companyType}
        />

        <RdvDataField
          label="Nombre comercial"
          value={company.trade_name}
        />

        <RdvDataField
          label="Actividad económica"
          value={company.economic_activity}
        />

        <RdvDataField
          label="Sitio web"
          value={company.website}
        />

        <RdvDataField
          label="Observaciones"
          value={company.notes}
        />
        <RdvDataField label="RFC" value={company.rfc}/>
        <RdvDataField label="Régimen fiscal" value={company.tax_regime}/>
      </dl>
    </section>
  );
}