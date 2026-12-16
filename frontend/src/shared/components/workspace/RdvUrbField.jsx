import RdvUrbDateInput from "./RdvUrbDateInput.jsx";
/** Campo compartido entre ficha de consulta y formulario de captura. */
import RdvDataField from "../ui/RdvDataField.jsx";
import RdvFormField from "../ui/RdvFormField.jsx";
import RdvInput from "../ui/RdvInput.jsx";
import RdvTextarea from "../ui/RdvTextarea.jsx";
import RdvSelect from "../ui/RdvSelect.jsx";

export default function RdvUrbField({ name, label, value, onChange, readOnly, options, multiline = false, ...props }) {
  if (readOnly) return <dl className={multiline ? "whitespace-pre-wrap break-words" : undefined}><RdvDataField label={label} value={options ? options.find((option) => String(option.value) === String(value))?.label : value} /></dl>;
  const id = props.id ?? `field-${name}`;
  const change = (event) => onChange(event.target.value);
  return <RdvFormField id={id} label={label} required={props.required}>
    {props.type === "date" ? <RdvUrbDateInput id={id} label={label} name={name} value={value} onChange={onChange} disabled={props.disabled} required={props.required}/>
      : options ? <RdvSelect id={id} name={name} value={value ?? ""} onChange={change} options={options} {...props} />
      : multiline ? <RdvTextarea id={id} name={name} value={value ?? ""} onChange={change} {...props} />
      : <RdvInput id={id} name={name} value={value ?? ""} onChange={change} {...props} />}
  </RdvFormField>;
}
