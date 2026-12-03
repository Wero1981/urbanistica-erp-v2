import RdvFileUploadButton from "../../../shared/components/ui/RdvFileUploadButton.jsx";

/** Selección temporal explícita hasta contar con un contrato de archivos patrimoniales. */
export default function RdvUrbPropertyAttachment({ name, label, value, onChange, readOnly, disabled }) {
  return <div className="space-y-2">
    <p className="text-sm font-medium">{label}</p>
    {readOnly ? <p className="text-sm text-slate-500">Sin archivo disponible</p> : <>
      <RdvFileUploadButton id={`property-${name}`} label={`Adjuntar ${label}`} accept=".pdf,.png,.jpg,.jpeg" disabled={disabled} onSelect={onChange} />
      {value && <p className="break-words text-sm text-amber-700">{value.name} · Sin guardar <button type="button" disabled={disabled} onClick={() => onChange(null)} className="underline">Quitar</button></p>}
      <p className="text-xs text-slate-500">La carga de este documento aún no está disponible.</p>
    </>}
  </div>;
}
