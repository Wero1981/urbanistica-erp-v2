/** Campo compartido entre ficha de consulta y formulario de captura. */
import RdvDataField from "../../../shared/components/ui/RdvDataField.jsx";
import RdvFormField from "../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvTextarea from "../../../shared/components/ui/RdvTextarea.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";

export default function RdvUrbPropertyField({ name, label, value, onChange, readOnly, options, multiline = false, ...props }) {
  if (readOnly) return <dl className={multiline ? "whitespace-pre-wrap break-words" : undefined}><RdvDataField label={label} value={options ? options.find((option) => String(option.value) === String(value))?.label : value} /></dl>;
  const id = `property-${name}`;
  const change = (event) => onChange(event.target.value);
  return <RdvFormField id={id} label={label} required={props.required}>
    {options ? <RdvSelect id={id} name={name} value={value ?? ""} onChange={change} options={options} {...props} />
      : multiline ? <RdvTextarea id={id} name={name} value={value ?? ""} onChange={change} {...props} />
      : <RdvInput id={id} name={name} value={value ?? ""} onChange={change} {...props} />}
  </RdvFormField>;
}
