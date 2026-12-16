import { ChevronDown, ChevronUp } from "lucide-react";

export default function RdvUrbExpandableDetails({expanded, onToggle, children}) {
  const Icon = expanded ? ChevronUp : ChevronDown;
  const label = expanded ? "Contraer detalles" : "Expandir detalles";
  return <button type="button" aria-expanded={expanded} onClick={onToggle}
    className="inline-flex items-center gap-1 text-primary" title={label} aria-label={label}>
    <Icon size={16} aria-hidden="true"/>{children}
  </button>;
}
