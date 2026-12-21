import {
  Building2,
  Car,
  BriefcaseBusiness,
  Users,
} from "lucide-react";

import {
  rdvUrbDashboardNumber,
} from "../utils/rdvUrbDashboardFormats.js";


export default function RdvUrbPatrimonialSummary({
  patrimonial,
}) {

  const indicators = [
    {
      label: "Inmuebles",
      value: patrimonial.properties.count,
      icon: Building2,
    },
    {
      label: "Vehículos",
      value: patrimonial.vehicles.count,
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
      {indicators.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          className="flex items-center gap-3 px-2 py-1"
        >
          <div className="rounded-lg bg-slate-100 p-2.5 text-slate-600">
            <Icon size={21} />
          </div>

          <div>
            <p className="text-xs text-text-muted">
              {label}
            </p>

            <p className="text-xl font-semibold tabular-nums">
              {rdvUrbDashboardNumber(value)}
            </p>
          </div>
        </div>
      ))}
    </section>
  );
}
