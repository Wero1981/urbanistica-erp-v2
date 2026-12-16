/**
 * Encabezado reutilizable para las páginas del ERP.
 *
 * Mantiene consistentes los títulos, descripciones
 * y acciones principales de cada módulo.
 */

export default function RdvPageHeader({
  title,
  description,
  actions,
  compact = false,
}) {
  return (
    <header className={compact ? "flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5" : "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"}>
      <div className="min-w-0">
        <h1 className={compact ? "flex items-center gap-2 text-base font-semibold" : "text-2xl font-semibold tracking-tight text-text"}>
          {title}
        </h1>

        {description && (
          <div className={compact ? "text-xs text-text-muted" : "mt-1 text-sm text-text-muted"}>
            {description}
          </div>
        )}
      </div>

      {actions && (
        <div className="flex shrink-0 items-center gap-3">
          {actions}
        </div>
      )}
    </header>
  );
}