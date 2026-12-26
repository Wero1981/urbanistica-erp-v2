import "./rdv-section-heading.css";

/** Conserva la semántica del encabezado o de la leyenda del grupo de campos. */
export default function RdvSectionHeading({ as: Tag = "h2", icon: Icon, shortcut, children, className = "" }) {
  return <Tag className={`rdv-section-heading ${className}`}>
    <Icon size={18} aria-hidden="true"/>
    <span>{children}</span>
    {shortcut && <kbd>{shortcut}</kbd>}
  </Tag>;
}
