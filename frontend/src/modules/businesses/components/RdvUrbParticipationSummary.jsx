const percentageFormatter = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export default function RdvUrbParticipationSummary({
  summary,
  loading = false,
  error = "",
}) {
  if (loading) {
    return (
      <p role="status" className="text-sm text-slate-500">
        Consultando participaciones...
      </p>
    );
  }

  if (error) {
    return (
      <p role="alert" className="text-sm text-red-700">
        {error}
      </p>
    );
  }

  if (!summary) {
    return null;
  }

  const assigned = Number(summary.assigned_percentage);
  const available = Number(summary.available_percentage);

  const progress = Math.min(
    100,
    Math.max(0, assigned),
  );

  const progressColor = !summary.is_valid
    ? "bg-red-600"
    : summary.is_complete
      ? "bg-emerald-600"
      : "bg-blue-600";

  return (
    <section
      aria-label="Resumen de participaciones"
      className="space-y-3 rounded-xl border border-border bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          Participaciones vigentes
        </h3>

        <span className="text-xs text-slate-500">
          Fecha: {summary.date}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <p className="text-xs text-slate-500">
            Socios vigentes
          </p>

          <p className="text-xl font-semibold">
            {summary.partners_count}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">
            Asignado
          </p>

          <p className="text-xl font-semibold">
            {percentageFormatter.format(assigned)} %
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">
            Disponible
          </p>

          <p className="text-xl font-semibold">
            {percentageFormatter.format(available)} %
          </p>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Porcentaje asignado"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className="h-2 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className={`h-full rounded-full transition-all ${progressColor}`}
          style={{
            width: `${progress}%`,
          }}
        />
      </div>

      {!summary.is_valid ? (
        <p role="alert" className="text-xs text-red-700">
          Las participaciones superan el 100 %.
        </p>
      ) : summary.is_complete ? (
        <p className="text-xs text-emerald-700">
          Participación completa.
        </p>
      ) : (
        <p className="text-xs text-slate-500">
          Existen porcentajes pendientes de asignar.
        </p>
      )}
    </section>
  );
}
