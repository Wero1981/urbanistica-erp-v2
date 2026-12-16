import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { rdvUrbDisplayDate, rdvUrbParseDate } from "../../utils/rdvUrbDate.js";

export default function RdvUrbDateInput({label,value,onChange,required=false,...props}) {
  const [text,setText] = useState(rdvUrbDisplayDate(value));
  const iso = rdvUrbParseDate(text);
  return <span className="relative inline-flex items-center">
    <input {...props} className="w-30 pr-6" aria-label={label} placeholder="DD/MM/AAAA"
      required={required} value={text} maxLength={10} pattern={iso ? undefined : "(?!)"}
      title="Escriba una fecha válida DD/MM/AAAA"
      onChange={event=>{
        const next=event.target.value;
        setText(next);
        onChange(rdvUrbParseDate(next));
      }}/>
    <CalendarDays size={15} className="pointer-events-none absolute right-1"/>
    <input type="date" disabled={props.disabled} tabIndex={-1} aria-label={"Calendario de "+label}
      className="absolute right-0 w-6 cursor-pointer opacity-0" value={iso}
      onClick={event=>event.currentTarget.showPicker?.()}
      onChange={event=>{
        setText(rdvUrbDisplayDate(event.target.value));
        onChange(event.target.value);
      }}/>
  </span>;
}
