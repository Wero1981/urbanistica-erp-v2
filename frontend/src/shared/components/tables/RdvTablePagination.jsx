import { ChevronLeft, ChevronRight } from "lucide-react";
import RdvSelect from "../ui/RdvSelect.jsx";

const sizes = [10, 25, 50, 100].map(value => ({ value, label: value + " por página" }));

export default function RdvTablePagination({ page, size, count, total, label, onPage, onSize }) {
  const pages = Math.max(1, Math.ceil(count / size));
  return <div className="flex flex-wrap items-center justify-between gap-2 text-text-muted">
    <span role="status">Mostrando {count ? (page - 1) * size + 1 : 0}–{Math.min(page * size, count)} de {count} {label}
      {count !== total && ` (total: ${total})`}</span>
    <nav aria-label="Paginación" className="flex flex-wrap items-center gap-1">
      <button type="button" className="border border-border bg-surface" aria-label="Página anterior"
        disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={16}/></button>
      <span className="rounded bg-primary px-3 py-1.5 text-text-inverse" aria-current="page">{page} / {pages}</span>
      <button type="button" className="border border-border bg-surface" aria-label="Página siguiente"
        disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={16}/></button>
      <label className="ml-2"><span className="sr-only">Registros por página</span>
        <RdvSelect options={sizes} value={size} onChange={event => onSize(Number(event.target.value))}/>
      </label>
    </nav>
  </div>;
}
