import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";
import { RDV_URB_PRIORITIES } from "../utils/rdvUrbNotifications.js";

export default function RdvUrbPriority({ priority }) {
  return <RdvStatusBadge variant={priority === "critical" ? "danger" : priority}>
    {RDV_URB_PRIORITIES[priority]}
  </RdvStatusBadge>;
}
