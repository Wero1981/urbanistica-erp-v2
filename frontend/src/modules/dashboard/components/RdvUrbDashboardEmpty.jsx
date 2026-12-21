import { Database } from "lucide-react";


/**
 * Estado informativo para secciones sin datos.
 */

export default function RdvUrbDashboardEmpty({
  title = "Sin información registrada",
  description,
  icon: Icon = Database,
  className = "",
}) {

  return (
    <div
      className={`
        flex min-h-[140px] flex-col
        items-center justify-center gap-2
        rounded-lg bg-slate-50/60
        px-4 py-5 text-center
        ${className}
      `}
    >

      <div className="rounded-full bg-slate-100 p-3">

        <Icon
          size={24}
          className="text-slate-400"
          strokeWidth={1.5}
        />

      </div>

      <p className="text-sm font-medium text-slate-600">
        {title}
      </p>

      {description && (
        <p className="max-w-xs text-xs text-text-muted">
          {description}
        </p>
      )}

    </div>
  );
}
