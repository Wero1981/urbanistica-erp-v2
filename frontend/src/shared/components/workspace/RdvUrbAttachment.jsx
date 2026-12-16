import RdvFileUploadButton from "../ui/RdvFileUploadButton.jsx";

export default function RdvUrbAttachment({
  label, file, onChange, disabled, compact, readOnly, onDownload,
  photo = true, accept = ".pdf,.png,.jpg,.jpeg", hint, id,
}) {
  const upload = { disabled, onSelect: onChange };
  return <div className="min-w-0 space-y-1">
    {!compact && <p className="font-medium">{label}</p>}
    {file && onDownload && <button type="button" disabled={disabled}
      className="break-all text-blue-700 underline" onClick={()=>onDownload(file)}>{file.name}</button>}
    {file && !onDownload && !compact && <p className="break-all">{file.name} · Pendiente de guardar</p>}
    {!file && readOnly && <p>Sin documento</p>}
    {!readOnly && <div className="flex flex-wrap items-center gap-1 [&_button]:min-h-6 [&_button]:text-xs">
      {(!file || !compact) && <>
        <RdvFileUploadButton id={id} label={compact ? label : file ? "Reemplazar" : "Adjuntar"} accept={accept} {...upload}/>
        {photo && <RdvFileUploadButton label="Foto" accept="image/jpeg,image/png" capture="environment" {...upload}/>}
      </>}
      {file && <button type="button" title={file.name} disabled={disabled} onClick={()=>onChange(null)}>
        Quitar {compact && file.name.slice(0,16)} ×
      </button>}
    </div>}
    {!readOnly && hint && <p className="text-xs text-text-muted">{hint}</p>}
  </div>;
}
