export default function RdvUrbFormSection({title, children, ...props}) {
  return <section className="min-w-0 space-y-2 border-b border-border p-3" {...props}>
    {title && <h2 className="font-semibold text-primary">{title}</h2>}
    {children}
  </section>;
}
