import { Download } from "lucide-react";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbAccessCard from "./RdvUrbAccessCard.jsx";

const instructions = [
  ["Windows", "Abre el archivo, elige Instalar certificado y selecciona Usuario actual. En el asistente, elige el almacén Entidades de certificación raíz de confianza y finaliza."],
  ["Linux (Debian y Ubuntu)", "Copia Urbanistica-CA.crt a /usr/local/share/ca-certificates/ con permisos de administrador y ejecuta sudo update-ca-certificates. Reinicia el navegador."],
  ["Android", "En Ajustes busca Instalar un certificado. Selecciona Certificado de CA, confirma tu identidad y elige el archivo descargado. Los nombres varían según el fabricante."],
  ["iPhone y iPad", "Abre el archivo e instala el perfil descargado en Ajustes. En General → Información → Ajustes de confianza de certificados, activa la confianza total para esta CA."],
  ["macOS", "Importa el archivo en Acceso a Llaveros. Abre el certificado, despliega Confianza y selecciona Confiar siempre para SSL. Cierra y autentica el cambio."],
];

export default function RdvUrbDeviceAccess({ data: { network, certificate }, busy, download }) {
  const alternative = Boolean(network.alternative_url &&
    (!network.primary_url || network.dns_ok === false || network.primary_available === false));
  return <div className="grid gap-3 lg:grid-cols-2">
    <RdvUrbAccessCard key={network.primary_url || network.alternative_url} network={network} expanded
      alternative={alternative} current={!network.primary_url && !network.alternative_url}/>
    <div className="min-w-0 space-y-3">
      <h3 className="font-semibold">Certificado público de la CA</h3>
      <RdvUrbButton variant="secondary" disabled={busy || !certificate} onClick={download}>
        <Download size={16}/>Descargar certificado público
      </RdvUrbButton>
      {certificate ? <>
        <p className="wrap-anywhere">SHA-256 · {certificate.sha256}</p>
        <p>Antes de instalar la CA, verifica su huella con el administrador por un canal independiente.
          Instálala solo si tu equipo necesita confiar en la CA de la organización.</p>
      </> : <p>El servidor no tiene un certificado público de CA disponible para descargar.</p>}
      {instructions.map(([platform, text]) => <details key={platform} className="rounded-lg border border-border p-2">
        <summary className="cursor-pointer font-semibold">{platform}</summary>
        <p className="mt-2 wrap-anywhere">{text}</p>
      </details>)}
    </div>
  </div>;
}
