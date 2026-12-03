import RdvFormField from "../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";

export default function RdvUrbBusinessField({ name, label, values, onChange, ...props }) {
  return <RdvFormField id={`business-${name}`} label={label} required={props.required}>
    <RdvInput id={`business-${name}`} name={name} value={values[name] ?? ""} onChange={(event) => onChange({ ...values, [name]: event.target.value })} {...props} />
  </RdvFormField>;
}
