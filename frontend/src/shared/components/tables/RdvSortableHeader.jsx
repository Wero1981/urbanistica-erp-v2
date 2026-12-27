import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

export default function RdvSortableHeader({ column, sort, onSort }) {
  const active = sort?.key === column.key;
  const ascending = active && sort.direction === "ascending";
  const Icon = active ? (ascending ? ArrowUp : ArrowDown) : ChevronsUpDown;
  return <button type="button" className="inline-flex items-center gap-1 px-0! uppercase"
    title={ascending ? "Orden descendente" : "Orden ascendente"}
    onClick={() => onSort({ key: column.key, direction: ascending ? "descending" : "ascending" })}>
    {column.header}<Icon size={14} aria-hidden className={active ? "text-primary" : "text-text-muted"}/>
  </button>;
}
