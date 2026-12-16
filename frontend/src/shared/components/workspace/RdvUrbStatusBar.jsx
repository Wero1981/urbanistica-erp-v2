export default function RdvUrbStatusBar({children,actions}) {
  return <footer className="flex shrink-0 items-center justify-between gap-3 bg-slate-800 px-3 py-1 text-white">
    <span role="status" className="truncate">{children}</span>
    <strong className="whitespace-nowrap tabular-nums">{actions}</strong>
  </footer>;
}
