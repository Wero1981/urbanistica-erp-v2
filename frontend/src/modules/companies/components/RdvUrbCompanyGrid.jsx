/**
 * Cuadrícula de empresas disponibles.
 *
 * @module modules/companies/components/RdvUrbCompanyGrid
 */

import RdvUrbCompanyCard from "./RdvUrbCompanyCard.jsx";

/**
 * Renderiza el catálogo de empresas.
 *
 * @param {Object} props
 * @param {Array<Object>} props.companies - Empresas disponibles.
 * @param {Function} props.onSelect - Acción de selección.
 * @param {number|string|null} props.selecting - Empresa en proceso.
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbCompanyGrid({
  companies,
  onSelect,
  onAction,
  selecting,
}) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {companies.map((company) => (
        <RdvUrbCompanyCard
          key={company.id}
          company={company}
          onSelect={onSelect}
          onAction={onAction}
          loading={selecting === company.id}
          disabled={selecting !== null}
        />
      ))}
    </div>
  );
}