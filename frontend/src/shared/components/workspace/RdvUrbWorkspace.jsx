import "./rdv-urb-workspace.css";

export default function RdvUrbWorkspace({children, contrast = false}) {
  return <section data-contrast={contrast || undefined} className="rdv-urb-sheet flex h-[calc(100dvh-var(--spacing-topbar))] min-w-0 flex-col overflow-hidden bg-surface text-xs">
    {children}
  </section>;
}
