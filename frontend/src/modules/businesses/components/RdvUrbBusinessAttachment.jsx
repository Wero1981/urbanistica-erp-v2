import RdvFileUploadButton from "../../../shared/components/ui/RdvFileUploadButton.jsx";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";

export default function RdvUrbBusinessAttachment({ label, file, onChange, disabled }) {
  return <div className="space-y-2">
    <RdvFileUploadButton label={label} accept=".pdf,.png,.jpg,.jpeg" onSelect={onChange} disabled={disabled} />
    <RdvFileUploadButton label="Tomar foto del documento" accept="image/jpeg,image/png" capture="environment" onSelect={onChange} disabled={disabled} className="ml-2" />
    {file && <p className="break-words text-sm">{file.name} · Pendiente de guardar <RdvButton variant="ghost" disabled={disabled} onClick={() => onChange(null)}>Quitar</RdvButton></p>}
    <p className="text-xs text-slate-500">Adjunte el documento escaneado en PDF, PNG o JPG, hasta 10 MB.</p>
  </div>;
}
