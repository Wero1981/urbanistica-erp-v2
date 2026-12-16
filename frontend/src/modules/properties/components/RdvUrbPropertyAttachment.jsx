import RdvUrbAttachment from "../../../shared/components/workspace/RdvUrbAttachment.jsx";

export default function RdvUrbPropertyAttachment({
  name, label, value, onChange, readOnly, disabled, persistent, onDownload, downloading,
}) {
  const stored = persistent && value?.id != null;
  return <RdvUrbAttachment id={`property-${name}`} label={label}
    file={readOnly && !stored ? null : value} onChange={onChange} readOnly={readOnly}
    disabled={disabled || (stored && downloading === value.id)}
    onDownload={stored ? onDownload : undefined} photo={false}
    hint={persistent ? "PDF, PNG o JPG, hasta 10 MB. Los cambios se aplican al guardar."
      : "La carga de este documento aún no está disponible."}/>;
}
