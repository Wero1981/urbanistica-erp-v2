/** Selección temporal explícita hasta contar con un contrato de archivos patrimoniales. */
export default function RdvUrbPropertyAttachment({ name, label, value, onChange, readOnly, disabled }) {
  return <div className="space-y-2">
    <label htmlFor={`property-${name}`} className="block text-sm font-medium">{label}</label>
    {readOnly ? <p className="text-sm text-slate-500">Sin archivo disponible</p> : <>
      <input id={`property-${name}`} type="file" accept=".pdf,.png,.jpg,.jpeg" disabled={disabled} className="block w-full text-sm" onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) onChange(file);
        event.target.value = "";
      }} />
      {value && <p className="break-words text-sm text-amber-700">{value.name} · Sin guardar <button type="button" disabled={disabled} onClick={() => onChange(null)} className="underline">Quitar</button></p>}
      <p className="text-xs text-slate-500">La carga de este documento aún no está disponible.</p>
    </>}
  </div>;
}
