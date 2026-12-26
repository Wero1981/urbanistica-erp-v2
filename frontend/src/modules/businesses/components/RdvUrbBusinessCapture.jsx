import { Wallet } from "lucide-react";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import { useRef } from "react";
import RdvForm from "../../../shared/components/ui/RdvForm.jsx";
import useRdvCaptureShortcuts from "../../../core/navigation/hooks/useRdvCaptureShortcuts.js";

/** Captura breve con los atajos y el formulario compartidos. */
export default function RdvUrbBusinessCapture({ children, title, error, busy, onCancel, ...props }) {
  const ref = useRef(null);
  useRdvCaptureShortcuts({ scope: "business.capture", busy, onSave: () => ref.current?.querySelector("form")?.requestSubmit(), onCancel });
  return <section ref={ref} className="rounded-2xl border border-border bg-white p-5">
    {error && <p role="alert" className="mb-4 text-red-700">{error}</p>}
    <RdvForm {...props} title={title && <RdvSectionHeading as="span" icon={Wallet}>{title}</RdvSectionHeading>} saving={busy} onCancel={onCancel}>{children}</RdvForm>
    <p className="mt-3 text-xs text-slate-500">Ctrl+Enter: guardar · Esc: cancelar</p>
  </section>;
}
