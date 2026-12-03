import RdvFileUploadButton from "../../../../shared/components/ui/RdvFileUploadButton.jsx";

/** Presentación reutilizable de adjuntos inmediatos o pendientes de guardar. */
const RDV_URB_DOCUMENT_TYPES = [
  ["poder", "Poderes"], ["identificacion", "INE"], ["acta", "Acta constitutiva"],
  ["asamblea", "Acta de asamblea"], ["rfc", "CSF"],
  ["comprobante", "Comprobante de domicilio"], ["fiel", "FIEL"], ["sello", "Sellos fiscales"],
];

export default function RdvUrbCompanyDocumentFields({ controller, representativeId = null, partnerId = null, compact = false, disabled = false }) {
  const { role, canWrite, documents, loading, error, busy, upload, download, remove, pending = [], removals = [], discard, reload } = controller;
  const types = representativeId == null && partnerId == null ? RDV_URB_DOCUMENT_TYPES.slice(5) : RDV_URB_DOCUMENT_TYPES;
  return <section className={compact ? "space-y-2" : "mt-6 space-y-4"} aria-label="Documentos adjuntos">
    {loading && <p role="status">Cargando adjuntos...</p>}
    {error && <p role="alert" className="text-red-700">{error} <button type="button" onClick={reload} disabled={busy || disabled} className="underline">Reintentar consulta</button></p>}
    <div className={compact ? "grid gap-3 lg:grid-cols-3" : "grid gap-4 md:grid-cols-2"}>
      {types.map(([type, label]) => <div key={type} className="min-w-0 rounded-xl border border-slate-200 p-3">
        <h3 className="font-medium">{label}</h3>
        {documents.filter((record) => record.document_type === type).map((record) => <div key={record.id} className="my-2 space-y-1 break-words text-sm">
          <button type="button" disabled={busy || disabled} onClick={() => download(record)} className="underline">Descargar {record.filename || record.title}</button>
          {record.valid_until && <p>Vigencia: {new Date(record.valid_from).toLocaleDateString("es-MX", { timeZone: "UTC" })} a {new Date(record.valid_until).toLocaleDateString("es-MX", { timeZone: "UTC" })} · {Date.now() > Date.parse(record.valid_until) ? "Vencido" : Date.now() < Date.parse(record.valid_from) ? "Aún no vigente" : "Vigente"}</p>}
          {canWrite && role === "administrador" && <button type="button" disabled={busy || disabled} onClick={() => remove(record)} className="block text-red-700">{removals.includes(record.id) ? "Deshacer baja pendiente" : "Dar de baja"}</button>}
        </div>)}
        {pending.filter((item) => item.document_type === type).map((item) => <div key={item.document_type} className="my-2 break-words text-sm text-amber-700">
          <p>{item.file.name} · Pendiente de guardar</p>
          <button type="button" disabled={disabled || busy} onClick={() => discard(item.document_type)} className="underline">Quitar selección</button>
        </div>)}
        {!loading && !pending.some((item) => item.document_type === type) && !documents.some((record) => record.document_type === type) && <p className="my-2 text-sm text-slate-500">Pendiente de adjuntar</p>}
        {canWrite && <RdvFileUploadButton
          label={`Adjuntar ${label}`}
          accept={type === "fiel" || type === "sello" ? ".cer" : ".pdf,.png,.jpg,.jpeg"}
          disabled={loading || disabled}
          busy={busy}
          onSelect={(file) => upload(file, type, label)}
          className="mt-3"
        />}
        {canWrite && partnerId != null && type !== "fiel" && type !== "sello" && <RdvFileUploadButton label={`Tomar foto: ${label}`} accept="image/jpeg,image/png" capture="environment" disabled={loading || disabled} busy={busy} onSelect={(file) => upload(file, type, label)} className="mt-2" />}
        {(type === "fiel" || type === "sello") && <p className="mt-2 text-xs text-slate-500">Certificado público .cer. La vigencia se obtiene del certificado.</p>}
      </div>)}
    </div>
  </section>;
}
