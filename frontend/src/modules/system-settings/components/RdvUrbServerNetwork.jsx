import RdvUrbAccessCard from "./RdvUrbAccessCard.jsx";
import RdvUrbSystemFields from "./RdvUrbSystemFields.jsx";
import { rdvUrbSystemDate } from "../utils/rdvUrbSystemValues.js";

function status(value, yes, no) {
  return value == null ? null : value ? yes : no;
}

export default function RdvUrbServerNetwork({ data: { network: n, certificate } }) {
  return <>
    <h3 className="font-semibold">Acceso desde otros equipos</h3>
    <div className="grid gap-3 lg:grid-cols-2">
      <RdvUrbAccessCard key={n.primary_url || "primary"} network={n} current={!n.primary_url && !n.alternative_url}/>
      <RdvUrbAccessCard key={n.alternative_url || "alternative"} network={n} alternative/>
    </div>
    <RdvUrbSystemFields fields={[
      ["Nombre del servidor", n.hostname], ["Sistema operativo del anfitrión", n.host_os], ["DNS o dominio", n.dns],
      ["Dirección IP actual", n.ip], ["Dirección IP anterior", n.previous_ip],
      ["Asignación", { static: "Fija", dhcp: "DHCP" }[n.assignment]], ["Puerto", n.port],
      ["Protocolo", n.protocol?.toUpperCase()], ["Último cambio de IP", rdvUrbSystemDate(n.changed_at)],
      ["HTTPS configurado", n.protocol ? n.protocol === "https" : null],
      ["HTTPS en esta sesión", window.location.protocol === "https:"],
      ["Resolución DNS", status(n.dns_ok, "Correcta", "Fallida")],
      ["Certificado HTTPS principal", status(n.certificate_ok, "Válido", "No válido")],
      ["Certificado HTTPS alternativo", status(n.alternative_certificate_ok, "Válido", "No válido")],
      ["Servicios", status(n.services_ok, "Operativos", "Con incidencias")],
      ["Inicio automático", status(n.autostart, "Habilitado", "Deshabilitado")],
    ]}/>
    <h3 className="font-semibold">Autoridad certificadora (CA)</h3>
    <RdvUrbSystemFields fields={[
      ["Autoridad", certificate?.authority], ["Válido desde", rdvUrbSystemDate(certificate?.valid_from)],
      ["Válido hasta", rdvUrbSystemDate(certificate?.valid_until)], ["Huella SHA-256 de la CA", certificate?.sha256],
    ]}/>
  </>;
}
