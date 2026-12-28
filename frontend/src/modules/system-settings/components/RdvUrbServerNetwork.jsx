import { useRef, useState } from "react";
import { Copy, ExternalLink, Globe, Network, QrCode, TriangleAlert } from "lucide-react";
import RdvUrbIconButton from "../../../shared/components/workspace/RdvUrbIconButton.jsx";
import RdvUrbSystemFields from "./RdvUrbSystemFields.jsx";
import { rdvUrbAccessQr } from "../utils/rdvUrbAccessQr.js";
import { rdvUrbAccessWarnings, rdvUrbSystemDate } from "../utils/rdvUrbSystemValues.js";

function RdvUrbAccessCard({ network, alternative = false }) {
  const link = useRef(null);
  const [show, setShow] = useState(false);
  const [feedback, setFeedback] = useState("");
  const title = alternative ? "Dirección alternativa" : "Dirección principal";
  const Icon = alternative ? Network : Globe;
  const url = alternative ? network.alternative_url : network.primary_url;
  async function copy() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      } else {
        // En HTTP de red local puede faltar la API moderna del portapapeles.
        const selection = window.getSelection();
        selection.selectAllChildren(link.current);
        if (!document.execCommand("copy")) {
          setFeedback("Enlace seleccionado. Usa la opción Copiar del navegador.");
          return;
        }
        selection.removeAllRanges();
      }
      setFeedback("Enlace copiado.");
    } catch {
      setFeedback("Selecciona el enlace para copiarlo manualmente.");
    }
  }
  return <article className="min-w-0 space-y-2 rounded-lg border border-border bg-surface-muted p-3">
    <h4 className="flex items-center gap-2 font-semibold text-primary"><Icon size={17}/>{title}</h4>
    <p ref={link} className="select-all text-base font-semibold wrap-anywhere">{url || "Pendiente de configuración"}</p>
    <div className="flex items-center gap-2">
      <RdvUrbIconButton icon={Copy} disabled={!url} label={`Copiar enlace · ${title}`} onClick={copy}/>
      <RdvUrbIconButton icon={ExternalLink} disabled={!url} label={`Abrir aplicación · ${title}`}
        onClick={() => window.open(url, "_blank", "noopener,noreferrer")}/>
      <RdvUrbIconButton icon={QrCode} disabled={!url} label={`Mostrar QR · ${title}`}
        aria-expanded={show} onClick={() => setShow(!show)}/>
    </div>
    <p role="status">{feedback}</p>
    {show && url && <svg viewBox="-4 -4 69 69" className="mx-auto w-60 max-w-full bg-white" shapeRendering="crispEdges"
      role="img" aria-label={`Código QR de ${title}`}>
      <path fill="black" d={rdvUrbAccessQr(url).map((row, y) =>
        row.map((dark, x) => dark ? `M${x} ${y}h1v1h-1z` : "").join("")).join("")}/>
    </svg>}
    {rdvUrbAccessWarnings(network, alternative).map(message =>
      <p key={message} className="flex gap-2 text-warning"><TriangleAlert className="shrink-0" size={15}/>{message}</p>)}
  </article>;
}

function status(value, yes, no) {
  return value == null ? null : value ? yes : no;
}

export default function RdvUrbServerNetwork({ data: { network: n } }) {
  return <>
    <h3 className="font-semibold">Acceso desde otros equipos</h3>
    <div className="grid gap-3 lg:grid-cols-2">
      <RdvUrbAccessCard key={n.primary_url || "primary"} network={n}/>
      <RdvUrbAccessCard key={n.alternative_url || "alternative"} network={n} alternative/>
    </div>
    <RdvUrbSystemFields fields={[
      ["Nombre del servidor", n.hostname], ["Sistema operativo del anfitrión", n.host_os], ["DNS o dominio", n.dns],
      ["Dirección IP actual", n.ip], ["Dirección IP anterior", n.previous_ip],
      ["Asignación", { static: "Fija", dhcp: "DHCP" }[n.assignment]], ["Puerto", n.port],
      ["Protocolo", n.protocol?.toUpperCase()], ["Último cambio de IP", rdvUrbSystemDate(n.changed_at)],
      ["Resolución DNS", status(n.dns_ok, "Correcta", "Fallida")],
      ["Certificado HTTPS principal", status(n.certificate_ok, "Válido", "No válido")],
      ["Certificado HTTPS alternativo", status(n.alternative_certificate_ok, "Válido", "No válido")],
      ["Servicios", status(n.services_ok, "Operativos", "Con incidencias")],
      ["Inicio automático", status(n.autostart, "Habilitado", "Deshabilitado")],
    ]}/>
  </>;
}
