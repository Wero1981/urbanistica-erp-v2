import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbPageHeader from "../../../shared/components/workspace/RdvUrbPageHeader.jsx";

import { Link, useNavigate } from "react-router-dom";
import { House, CarFront } from "lucide-react";

import useRdvUrbPropertyShortcuts from "../hooks/useRdvUrbPropertyShortcuts.js";

const RDV_URB_PROPERTY_CATEGORIES = [
  {
    key: "property", label: "Inmuebles",
    title: "Inmuebles",
    description: "Casas, terrenos, edificios, ranchos y locales.",
    icon: House,
    path: "/propiedades/inmuebles",
  },
  {
    key: "vehicle", label: "Vehículos",
    title: "Vehículos",
    description: "Automóviles, camionetas y otros vehículos.",
    icon: CarFront,
    path: "/propiedades/vehiculos",
  },
];

export default function RdvUrbPropertiesPage() {
  const navigate = useNavigate();
  useRdvUrbPropertyShortcuts({
    sections: RDV_URB_PROPERTY_CATEGORIES,
    onSection: (key) => navigate(RDV_URB_PROPERTY_CATEGORIES.find((item) => item.key === key).path),
  });
  return (
    <RdvUrbWorkspace>
      <RdvUrbPageHeader title="Propiedades" description="Patrimonio de la empresa activa"/>
      <div className="min-h-0 flex-1 overflow-auto">
        {RDV_URB_PROPERTY_CATEGORIES.map(({ title, description, icon: Icon, path }, index) => (
          <Link
            key={path}
            to={path}
            aria-keyshortcuts={`Alt+${index + 1}`}
            className="flex flex-wrap items-center gap-3 border-b border-border px-3 py-2 hover:bg-primary-soft"
          >
            <RdvSectionHeading icon={Icon} shortcut={`Alt+${index + 1}`}>{title}</RdvSectionHeading>
            <p className="text-text-muted">
              {description}
            </p>
          </Link>
        ))}
      </div>
    </RdvUrbWorkspace>
  );
}
