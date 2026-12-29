import { useState } from "react";
import { History, Monitor } from "lucide-react";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbAuditLog from "./RdvUrbAuditLog.jsx";
import RdvUrbConnections from "./RdvUrbConnections.jsx";

export default function RdvUrbAudit() {
  const [connections, select] = useState(false);
  return <div className="space-y-3">
    <nav aria-label="Auditoría" className="flex flex-wrap gap-1 rounded-lg bg-surface-muted p-1">
      {[[false, History, "Bitácora de auditoría"], [true, Monitor, "Equipos conectados"]].map(([key, Icon, label]) =>
        <RdvUrbButton key={label} variant={connections === key ? "primary" : "ghost"}
          aria-pressed={connections === key} onClick={() => select(key)}><Icon size={16}/>{label}</RdvUrbButton>)}
    </nav>
    {connections ? <RdvUrbConnections/> : <RdvUrbAuditLog/>}
  </div>;
}
