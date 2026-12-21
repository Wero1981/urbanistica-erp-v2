import { ChevronDown, ChevronRight } from "lucide-react";
import { rdvUrbMonthLabel, rdvUrbFormatCents } from "../utils/rdvUrbGroupMovements.js";

export default function RdvUrbMonthGroup({ group, expanded, onToggle, disabled = false }) {
  const Icon = expanded ? ChevronDown : ChevronRight;

  return (
    <tr className="bg-slate-100 font-semibold text-slate-700">
      <td colSpan={3}>
        <button
          type="button"
          disabled={disabled}
          aria-expanded={expanded}
          onClick={onToggle}
          className="flex w-full items-center gap-2 text-left"
        >
          <Icon size={16} aria-hidden="true" />
          <span>{rdvUrbMonthLabel(group.month)}</span>
          <span className="text-xs font-normal text-slate-500">
            {group.rows.length} registros
          </span>
        </button>
      </td>
      <td className="text-right whitespace-nowrap">
        {rdvUrbFormatCents(group.total)}
      </td>
      <td colSpan={2}></td>
    </tr>
  );
}
