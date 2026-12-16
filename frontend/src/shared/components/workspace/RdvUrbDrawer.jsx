import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function RdvUrbDrawer({label, children, onCancel, centered = false}) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const panel = dialog.current;
    panel.showModal();
    return () => panel.close();
  }, []);
  const layout = centered ? "m-auto max-w-md" : "inset-y-0 right-0 left-auto m-0 h-dvh max-h-none max-w-2xl";
  return createPortal(
    <dialog ref={dialog} aria-label={label} onCancel={event => {
      event.preventDefault();
      onCancel?.();
    }} className={`rdv-urb-drawer rdv-urb-compact fixed w-full overflow-auto bg-surface p-4 backdrop:bg-slate-900/35 ${layout}`}>
      {children}
    </dialog>, document.body,
  );
}
