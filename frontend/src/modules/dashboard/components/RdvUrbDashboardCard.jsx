/**
 * Contenedor reutilizable para las secciones del dashboard.
 */

export default function RdvUrbDashboardCard({
  title,
  description,
  actions,
  children,
  className = "",
}) {
  return (
    <section
      className={`
        min-w-0 rounded-xl border border-border
        bg-surface p-3 shadow-sm
        ${className}
      `}
    >
      <header className="mb-3 flex items-start justify-between gap-2">

        <div>
          <h2 className="text-sm font-semibold">
            {title}
          </h2>

          {description && (
            <p className="mt-0.5 text-xs text-text-muted">
              {description}
            </p>
          )}
        </div>

        {actions}

      </header>

      {children}

    </section>
  );
}
