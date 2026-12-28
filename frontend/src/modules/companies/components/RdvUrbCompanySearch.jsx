/**
 * Controles de búsqueda y creación de empresas.
 *
 * @module modules/companies/components/RdvUrbCompanySearch
 */

import { Search, Plus } from "lucide-react";

import RdvButton from "../../../shared/components/ui/RdvButton.jsx";

/**
 * Muestra el buscador y la acción de creación.
 *
 * @param {Object} props
 * @param {string} props.value - Texto de búsqueda.
 * @param {Function} props.onChange - Actualiza la búsqueda.
 * @param {boolean} props.canCreate - Permiso de creación.
 * @param {Function} props.onCreate - Abre el formulario.
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbCompanySearch({
  value,
  onChange,
  compact = false,
  canCreate,
  onCreate,
}) {
  return (
    <div className={compact ? "" : "mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"}>

      <div className="relative w-full sm:max-w-md">
        <Search
          size={19}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"
        />

        <input
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Buscar empresa por nombre o RFC..."
          aria-label="Buscar empresas"
          className={`w-full rounded-xl border border-border bg-surface pl-12 pr-4 text-text outline-none transition focus:border-primary ${compact ? "py-2 text-sm" : "py-3"}`}
        />
      </div>

      {canCreate && (
        <RdvButton
          type="button"
          onClick={onCreate}
        >
          <Plus size={18} />
          Crear empresa
        </RdvButton>
      )}

    </div>
  );
}