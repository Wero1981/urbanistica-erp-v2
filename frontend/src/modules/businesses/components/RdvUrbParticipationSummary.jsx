import useRdvUrbParticipationSummary from "../hooks/useRdvUrbParticipationSummary.js";

export default function RdvUrbParticipationSummary({companyId,id,date}) {
  const {data,error,reload}=useRdvUrbParticipationSummary(companyId,id,date);
  if(error)return <button onClick={reload}>{error} · Reintentar</button>;
  if(data?.date!==date)return <span>Consultando…</span>;
  const assigned=Number(data.assigned_percentage);
  return <div className="flex flex-1 flex-wrap items-center gap-3">
    <span>Socios vigentes <b>{data.partners_count}</b></span>
    <span>Asignado <b>{assigned}%</b></span>
    <span>Disponible <b>{Number(data.available_percentage)}%</b></span>
    <progress aria-label="Porcentaje asignado" value={assigned} max={100} className="h-1.5 max-w-52 flex-1 accent-blue-600"/>
    {!data.is_valid && <span role="alert">Se supera el 100 %</span>}
  </div>;
}
