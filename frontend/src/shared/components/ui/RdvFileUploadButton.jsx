import { useId, useRef } from "react";
import { Upload } from "lucide-react";
import RdvButton from "./RdvButton.jsx";

/** Selector de archivos; el consumidor controla la validación y el guardado. */
export default function RdvFileUploadButton({
  id,
  label = "Adjuntar archivo",
  accept,
  capture,
  disabled = false,
  busy = false,
  onSelect,
  className = "",
}) {
  const generatedId = useId();
  const inputRef = useRef(null);
  const inputId = id || generatedId;

  return <span className={`inline-flex max-w-full ${className}`}>
    <input
      ref={inputRef}
      id={inputId}
      type="file"
      hidden
      accept={accept}
      capture={capture}
      disabled={disabled || busy}
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file && !disabled && !busy) onSelect?.(file);
      }}
    />
    <RdvButton
      variant="secondary"
      disabled={disabled || busy}
      aria-label={label}
      aria-busy={busy}
      aria-controls={inputId}
      onClick={() => inputRef.current?.click()}
      className="max-w-full"
    >
      <Upload size={18} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 break-words">{busy ? "Procesando…" : label}</span>
    </RdvButton>
  </span>;
}
