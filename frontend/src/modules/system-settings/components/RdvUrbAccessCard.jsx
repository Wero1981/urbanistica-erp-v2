import { useRef, useState } from "react";
import { Copy, ExternalLink, Globe, Network, QrCode, TriangleAlert } from "lucide-react";
import RdvUrbIconButton from "../../../shared/components/workspace/RdvUrbIconButton.jsx";
import { rdvUrbAccessQr } from "../utils/rdvUrbAccessQr.js";
import { rdvUrbAccessWarnings } from "../utils/rdvUrbSystemValues.js";

export default function RdvUrbAccessCard({ network, alternative = false, expanded = false, current = false }) {
  const link = useRef(null);
  const [show, setShow] = useState(expanded);
  const [feedback, setFeedback] = useState("");
  const title = current ? "Dirección de esta sesión" : alternative ? "Dirección alternativa" : "Dirección principal";
  const Icon = alternative ? Network : Globe;
  const url = current ? window.location.origin + "/" : alternative ? network.alternative_url : network.primary_url;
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
    {current ? <p>Esta dirección puede funcionar solo en este equipo.</p> : rdvUrbAccessWarnings(network, alternative).map(message =>
      <p key={message} className="flex gap-2 text-warning"><TriangleAlert className="shrink-0" size={15}/>{message}</p>)}
  </article>;
}
