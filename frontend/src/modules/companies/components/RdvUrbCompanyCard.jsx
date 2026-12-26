/**
 * Tarjeta de selección de empresa.
 *
 * Presenta la información básica de una empresa
 * y permite seleccionarla como espacio de trabajo.
 *
 * @module modules/companies/components/RdvUrbCompanyCard
 */

import { Building2, ArrowRight } from "lucide-react";

import RdvUrbCompanyActionsMenu from "./RdvUrbCompanyActionsMenu.jsx";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";

/**
 * Representa una empresa disponible en el selector.
 *
 * @param {Object} props - Propiedades del componente.
 * @param {Object} props.company - Empresa obtenida de la API.
 * @param {number|string} props.company.id - Identificador.
 * @param {string} props.company.name - Razón social.
 * @param {string} [props.company.trade_name] - Nombre comercial.
 * @param {string} [props.company.rfc] - RFC.
 * @param {Function} props.onSelect - Función para seleccionar.
 * @param {boolean} props.loading - Indica si se está seleccionando.
 * @param {boolean} props.disabled - Bloquea temporalmente la selección.
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbCompanyCard({
  company,
  onSelect,
  onAction,
  loading = false,
  disabled = false,
}) {
  const active = company.is_active !== false;
  return (
    <article className="flex flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm transition hover:border-primary hover:shadow-md">

      <div className="flex items-center justify-between">
        <Building2 size={30} className="text-primary" />

        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${active
            ? "bg-success-soft text-success" : "bg-surface-muted text-text-muted"}`}>
            {active ? "Activa" : "Inactiva"}
          </span>
          {onAction && <RdvUrbCompanyActionsMenu company={company} disabled={disabled} onAction={onAction}/>}
        </div>
      </div>

      <h3 className="mt-6 text-sm font-semibold text-text">
        {company.trade_name || company.name}
      </h3>

      {company.trade_name && (
        <p className="mt-1 text-text-muted">
          {company.name}
        </p>
      )}

      {Object.hasOwn(company, "rfc") && <p className="mt-3 text-text-muted">
        RFC: {company.rfc || "Pendiente de captura"}
      </p>}

      <div className="mt-auto pt-6">
        <RdvButton
          type="button"
          className="w-full"
          disabled={disabled || !active}
          onClick={() => onSelect(company.id)}
        >
          {loading ? "Ingresando..." : "Ingresar"}

          <ArrowRight size={17} />
        </RdvButton>
      </div>

    </article>
  );
}