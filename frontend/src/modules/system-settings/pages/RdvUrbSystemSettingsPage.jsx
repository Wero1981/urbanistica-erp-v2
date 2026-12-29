import { CalendarClock, Download, HardDrive, Info, Monitor, RefreshCw, Save, Search, Server } from "lucide-react";
import { useState } from "react";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbIconButton from "../../../shared/components/workspace/RdvUrbIconButton.jsx";
import RdvUrbSystemFields from "../components/RdvUrbSystemFields.jsx";
import RdvUrbDeviceAccess from "../components/RdvUrbDeviceAccess.jsx";
import RdvUrbServerNetwork from "../components/RdvUrbServerNetwork.jsx";
import useRdvUrbSystemSettings from "../hooks/useRdvUrbSystemSettings.js";
import { rdvUrbSystemDate } from "../utils/rdvUrbSystemValues.js";

const pending = "Pendiente de configuración";

const deployments = { development: "Desarrollo", windows: "Windows nativo", docker: "Docker sobre Linux" };

function RdvUrbGeneral({ data: { general: g }, busy, rename }) {
  const [name, setName] = useState(g.name ?? "");
  return <>
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
      event.preventDefault();
      if (!busy && name.trim()) rename(name.trim());
    }}>
      <div className="min-w-0 max-w-md flex-auto">
        <RdvInput id="installation-name" label="Nombre de instalación" maxLength={120} required
          value={name} placeholder={pending} disabled={busy} onChange={event => setName(event.target.value)}/>
      </div>
      <RdvUrbButton type="submit" disabled={busy || !name.trim() || name.trim() === g.name}>
        <Save size={16}/>Guardar nombre
      </RdvUrbButton>
    </form>
    <RdvUrbSystemFields fields={[
      ["Identificador permanente", g.installation_id], ["Versión instalada del ERP", g.version],
      ["Modalidad de despliegue", deployments[g.deployment]],
      ["Ambiente de ejecución", { production: "Producción", staging: "Preproducción", development: "Desarrollo" }[g.environment]],
      ["Fecha de instalación", rdvUrbSystemDate(g.installed_at)], ["Estado del sistema", g.status],
    ]}/>
  </>;
}

function RdvUrbProgress({ value, label }) {
  return <div className="space-y-1">
    <p>{label} · {value == null ? pending : value + "%"}</p>
    {value != null && <progress className="w-full accent-primary" aria-label={label} value={value} max={100}/>}
  </div>;
}

function size(bytes) {
  if (bytes == null) return null;
  const unit = Math.min(4, Math.floor(Math.log2(Math.max(1, bytes)) / 10));
  return (bytes / 1024 ** unit).toLocaleString("es-MX", { maximumFractionDigits: 2 }) + " " +
    ["B", "KiB", "MiB", "GiB", "TiB"][unit];
}

function RdvUrbStorage({ data: { storage: s, general } }) {
  const percent = s.total && s.used != null && s.used <= s.total ? Math.round(100 * s.used / s.total) : null;
  return <>
    <RdvUrbSystemFields fields={[
      [general.deployment === "docker" ? "Documentos dentro del contenedor" : "Directorio de documentos", s.directory],
      ...(s.host_directory ? [["Directorio del anfitrión", s.host_directory]] : []),
      ["Documentos de empresas", s.company_directory], ["Documentos de propiedades", s.property_directory],
      ["Estado del almacenamiento", s.status],
      ["Permisos de escritura", s.writable], ["Capacidad total", size(s.total)],
      ["Espacio utilizado", size(s.used)], ["Espacio disponible", size(s.available)],
    ]}/>
    {general.deployment === "docker" && <p>El espacio corresponde al volumen visible desde el contenedor.</p>}
    <RdvUrbProgress label="Utilización" value={percent}/>
  </>;
}

function RdvUrbUpdates({ data: { general, updates: u } }) {
  return <>
    <RdvUrbSystemFields fields={[
      ["Plataforma", deployments[general.deployment]],
      ["Versión instalada", general.version], ["Versión disponible", u.available_version],
      ["Canal de actualización", u.channel], ["Última comprobación", rdvUrbSystemDate(u.checked_at)],
      ["Estado de actualización", u.status],
    ]}/>
    <RdvUrbProgress label="Progreso de instalación" value={u.progress}/>
    <div className="flex flex-wrap gap-2">
      {[[Search, "Buscar actualizaciones"], [Download, "Instalar actualización"], [CalendarClock, "Programar actualización"]]
        .map(([Icon, label]) => <RdvUrbButton key={label} disabled variant="secondary"><Icon size={16}/>{label}</RdvUrbButton>)}
    </div>
    <p>Servicio pendiente de integración. Las actualizaciones requerirán autorización del administrador.</p>
    <h3 className="font-semibold">Novedades de la versión</h3>
    <p className="whitespace-pre-wrap wrap-anywhere">{u.notes || pending}</p>
    <h3 className="font-semibold">Historial de actualizaciones</h3>
    {u.history?.map((entry, index) => <RdvUrbSystemFields key={index} fields={[
      ["Versión", entry.version], ["Instalación", rdvUrbSystemDate(entry.installed_at)], ["Estado", entry.status],
    ]}/>) ?? pending}
    {u.history?.length === 0 && "Sin actualizaciones registradas."}
  </>;
}

function RdvUrbDevices({ data, busy, download }) {
  return <>
    <RdvUrbDeviceAccess data={data} busy={busy} download={download}/>
    <h3 className="font-semibold">Impresoras y escáneres</h3>
    <p>Impresoras · Integración pendiente</p>
    <div><RdvUrbButton variant="secondary" disabled><Download size={16}/>Descargar instalador del Device Agent</RdvUrbButton></div>
    <p>Escáneres · Integración pendiente</p>
  </>;
}

const sections = [
  ["General", Info, RdvUrbGeneral],
  ["Servidor y red", Server, RdvUrbServerNetwork],
  ["Almacenamiento", HardDrive, RdvUrbStorage],
  ["Actualizaciones", Download, RdvUrbUpdates],
  ["Dispositivos", Monitor, RdvUrbDevices],
];

export default function RdvUrbSystemSettingsPage() {
  const [selected, select] = useState(0);
  const state = useRdvUrbSystemSettings();
  const [title, Icon, Panel] = sections[selected];
  return <section className="space-y-3 rounded-lg border border-border bg-surface p-3">
    <div className="flex items-center justify-between gap-2">
      <RdvSectionHeading icon={Icon}>Configuración del sistema</RdvSectionHeading>
      <RdvUrbIconButton icon={RefreshCw} label="Volver a consultar" disabled={state.busy} onClick={state.reload}/>
    </div>
    <nav className="flex flex-wrap gap-1 rounded-lg bg-surface-muted p-1" aria-label="Configuración del sistema">
      {sections.map(([label, Symbol], index) => <RdvUrbButton key={label} aria-pressed={selected === index}
        variant={selected === index ? "primary" : "ghost"} onClick={() => select(index)}>
        <Symbol size={16}/>{label}
      </RdvUrbButton>)}
    </nav>
    {(state.busy || state.message) && <p role="status">{state.busy ? "Procesando…" : state.message}</p>}
    {state.data && <section aria-label={title} className="space-y-4 p-1">
      <Panel key={state.data.general.name} {...state}/>
    </section>}
  </section>;
}
