import RdvUrbField from "../../../shared/components/workspace/RdvUrbField.jsx";

export default function RdvUrbBusinessField({ name, label, values, onChange, ...props }) {
  return <RdvUrbField id={`business-${name}`} name={name} label={label}
    value={values[name] ?? ""} onChange={value => onChange({ ...values, [name]: value })} {...props} />;
}
