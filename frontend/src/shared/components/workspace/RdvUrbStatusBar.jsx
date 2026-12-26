export default function RdvUrbStatusBar({children,actions}) {
  return <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-surface px-4 py-1 text-text-muted">
    <span role="status" className="truncate">{children}</span>
    <strong className="whitespace-nowrap tabular-nums">{actions}</strong>
  </footer>;
}
