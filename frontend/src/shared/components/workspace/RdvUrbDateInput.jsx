import { useState } from "react";
import { CalendarDays } from "lucide-react";
import RdvMaskedInput from "../ui/RdvMaskedInput.jsx";
import { rdvUrbDisplayDate, rdvUrbParseDate } from "../../utils/rdvUrbDate.js";
import { rdvUrbNormalizeDigits } from "../../utils/rdvUrbNormalizers.js";
import { rdvUrbMaskDate } from "../../utils/rdvUrbMasks.js";

export default function RdvUrbDateInput({ label, value = "", onChange, required = false, min, max, className = "", ...props }) {
  const external = value ?? "";
  const [draft, setDraft] = useState({ external, text: rdvUrbNormalizeDigits(rdvUrbDisplayDate(external)) });
  if (draft.external !== external) setDraft({ external, text: rdvUrbNormalizeDigits(rdvUrbDisplayDate(external)) });
  const iso = rdvUrbParseDate(rdvUrbMaskDate(draft.text));
  const message = draft.text && !iso ? "Escriba una fecha real DD/MM/AAAA." :
    iso && min && iso < min ? `La fecha mínima es ${rdvUrbDisplayDate(min)}.` :
    iso && max && iso > max ? `La fecha máxima es ${rdvUrbDisplayDate(max)}.` :
    required && !iso ? "Este campo es obligatorio." : "";
  return <span className="relative inline-flex items-center">
    <RdvMaskedInput {...props} compact mask="date" className={`w-30 pr-6 ${className}`}
      aria-label={label} placeholder="DD/MM/AAAA" required={required} value={draft.text}
      validationMessage={message} onChange={event => {
        const text = event.target.value;
        const next = rdvUrbParseDate(rdvUrbMaskDate(text));
        setDraft({ external: next, text });
        onChange(next);
      }}/>
    <CalendarDays size={15} className="pointer-events-none absolute right-1"/>
    <input type="date" disabled={props.disabled || props.readOnly} tabIndex={-1}
      aria-label={`Calendario de ${label ?? "fecha"}`} min={min} max={max}
      className="absolute right-0 w-6 cursor-pointer opacity-0" value={iso}
      onClick={event => event.currentTarget.showPicker?.()}
      onChange={event => {
        const next = event.target.value;
        setDraft({ external: next, text: rdvUrbNormalizeDigits(rdvUrbDisplayDate(next)) });
        onChange(next);
      }}/>
  </span>;
}
