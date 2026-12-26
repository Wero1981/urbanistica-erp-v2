import RdvSectionHeading from "../ui/RdvSectionHeading.jsx";

export default function RdvUrbFormSection({title, icon, shortcut, children, ...props}) {
  return <section className="min-w-0 space-y-2 border-b border-border p-3" {...props}>
    {title && <RdvSectionHeading icon={icon} shortcut={shortcut}>{title}</RdvSectionHeading>}
    {children}
  </section>;
}
