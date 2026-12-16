import "./rdv-urb-workspace.css";

export default function RdvUrbWorkspace({children}) {
  return <section className="rdv-urb-sheet flex h-[calc(100dvh-5rem)] min-w-0 flex-col overflow-hidden bg-surface text-xs">
    {children}
  </section>;
}
