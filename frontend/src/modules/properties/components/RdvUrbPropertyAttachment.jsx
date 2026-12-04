import RdvFileUploadButton from "../../../shared/components/ui/RdvFileUploadButton.jsx";

/** Documento persistente de inmueble o adjunto temporal de Vehículos. */
export default function RdvUrbPropertyAttachment({ name, label, value, onChange, readOnly, disabled, persistent = false, onDownload, downloading }) {
  if (persistent) return <div className="space-y-2">
    <p className="text-sm font-medium">{label}</p>
    {value?.id ? <button type="button" disabled={disabled || downloading === value.id} onClick={() => onDownload?.(value)} className="break-words text-sm text-blue-700 underline disabled:opacity-50">{downloading === value.id ? "Descargando…" : value.name}</button>
      : <p className="break-words text-sm text-slate-500">{value ? `${value.name} · Pendiente de guardar` : "Sin documento"}</p>}
    {!readOnly && <>
      <RdvFileUploadButton id={`property-${name}`} label={value ? `Reemplazar ${label}` : `Adjuntar ${label}`} accept=".pdf,.png,.jpg,.jpeg" disabled={disabled} onSelect={onChange} />
      {value && <button type="button" disabled={disabled} onClick={() => onChange(null)} className="ml-2 text-sm text-red-700 underline">Quitar</button>}
      <p className="text-xs text-slate-500">PDF, PNG o JPG, hasta 10 MB. Los cambios se aplican al guardar.</p>
    </>}
  </div>;
  return <div className="space-y-2">
    <p className="text-sm font-medium">{label}</p>
    {readOnly ? <p className="text-sm text-slate-500">Sin archivo disponible</p> : <>
      <RdvFileUploadButton id={`property-${name}`} label={`Adjuntar ${label}`} accept=".pdf,.png,.jpg,.jpeg" disabled={disabled} onSelect={onChange} />
      {value && <p className="break-words text-sm text-amber-700">{value.name} · Sin guardar <button type="button" disabled={disabled} onClick={() => onChange(null)} className="underline">Quitar</button></p>}
      <p className="text-xs text-slate-500">La carga de este documento aún no está disponible.</p>
    </>}
  </div>;
}
