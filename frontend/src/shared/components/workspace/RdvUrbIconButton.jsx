import RdvUrbButton from "./RdvUrbButton.jsx";

export default function RdvUrbIconButton({icon: Icon, label, ...props}) {
  return <RdvUrbButton variant="ghost" title={label} aria-label={label} {...props}>
    <Icon size={16} aria-hidden="true"/>
  </RdvUrbButton>;
}
