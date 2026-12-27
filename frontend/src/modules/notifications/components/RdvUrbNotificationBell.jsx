import { Bell } from "lucide-react";
import { NavLink } from "react-router-dom";
import useRdvUrbNotifications from "../hooks/useRdvUrbNotifications.js";

export default function RdvUrbNotificationBell({ state }) {
  const { data, error } = useRdvUrbNotifications(null, "summary");
  const label = error ? "Centro de alertas · Contador no disponible" : `Centro de alertas · ${data?.unread ?? 0} sin leer`;
  const color = data?.critical ? "bg-danger" : data?.warning ? "bg-warning" : "bg-info";
  return <NavLink to="/alertas" state={state} title={label} aria-label={label}
    className="relative rounded-lg p-2 text-primary hover:bg-primary-soft aria-[current=page]:bg-primary-soft">
    <Bell size={20}/>
    {data?.unread > 0 && <span className={`absolute -top-1 -right-1 min-w-4 rounded-full px-1 text-center text-[10px] leading-4 font-bold text-text-inverse ${color}`}>
      {data.unread > 99 ? "99+" : data.unread}
    </span>}
  </NavLink>;
}
