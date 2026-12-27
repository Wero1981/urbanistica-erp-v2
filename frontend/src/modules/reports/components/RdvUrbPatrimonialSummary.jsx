import {
  Building2,
  Car,
  BriefcaseBusiness,
  Users,
} from "lucide-react";

import {
  rdvUrbReportsNumber,
  rdvUrbReportsMoney,
} from "../utils/rdvUrbReportsFormats.js";


export default function RdvUrbPatrimonialSummary({
  patrimonial,
}) {

  const indicators = [
    {
      label: "Inmuebles",
      value: patrimonial.properties.count,
      detail: rdvUrbReportsMoney(patrimonial.properties.value) + " · " + patrimonial.properties.without_value + " sin valor",
      icon: Building2,
    },
    {
      label: "Vehículos",
      value: patrimonial.vehicles.count,
      detail: rdvUrbReportsMoney(patrimonial.vehicles.value) + " · " + patrimonial.vehicles.without_value + " sin valor",
      icon: Car,
    },
    {
      label: "Negocios",
      value: patrimonial.businesses.count,
      icon: BriefcaseBusiness,
    },
    {
      label: "Socios",
      value: patrimonial.partners.count,
      icon: Users,
    },
  ];

  return (
    <section
      className="
        grid grid-cols-2 gap-3
        rounded-xl border border-border
        bg-surface p-3 lg:grid-cols-4
      "
    >
      {indicators.map(({ label, value, detail, icon: Icon }) => (
        <div
          key={label}
          className="flex items-center gap-3 px-2 py-1"
        >
          <div className="rounded-lg bg-slate-100 p-2.5 text-slate-600">
            <Icon size={21} />
          </div>

          <div className="min-w-0 wrap-anywhere">
            <p className="text-xs text-text-muted">
              {label}
            </p>

            <p className="text-xl font-semibold tabular-nums">
              {rdvUrbReportsNumber(value)}
            </p>
            {detail && <p className="text-xs text-text-muted">{detail}</p>}
          </div>
        </div>
      ))}
    </section>
  );
}
