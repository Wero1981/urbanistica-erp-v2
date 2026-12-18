import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useRdvUrbCompany } from "../../companies/index.js";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import useRdvCaptureShortcuts from "../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import useRdvUrbPendingChanges from "../../../shared/hooks/useRdvUrbPendingChanges.js";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import { rdvUrbMergeSavedRow, rdvUrbToday } from "../utils/rdvUrbSheet.js";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";
import RdvUrbBusinessForm from "../components/RdvUrbBusinessForm.jsx";
import RdvUrbBusinessSheet from "../components/RdvUrbBusinessSheet.jsx";
export default function RdvUrbBusinessPage() {
  const { activeCompany } = useRdvUrbCompany();
  const { role } = useRdvUrbAuth();
  const { id } = useParams();
  const canWrite = rdvUrbCanWrite(role);
  if (id)
    return (
      <RdvUrbBusinessDetail
        key={`${activeCompany.id}-${id}`}
        company={activeCompany}
        id={id}
        canWrite={canWrite}
      />
    );
  return (
    <RdvUrbBusinessList
      key={activeCompany.id}
      companyId={activeCompany.id}
      canWrite={canWrite}
    />
  );
}

function RdvUrbBusinessList({ companyId, canWrite }) {
  const [search, setSearch] = useState("");
  const query = useRdvUrbBusinessQuery(
    useCallback(() => service.list(companyId), [companyId]),
  );

  const { state } = useLocation();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(Boolean(canWrite && state?.newBusiness));
  const formRef = useRef(null);
  const mutation = useRdvUrbBusinessMutation();
  useRdvUrbPendingChanges(editing, mutation.busy);
  useEffect(() => {
    if (state?.newBusiness) navigate("/negocios", { replace: true, state: null });
  }, [state, navigate]);

  function cancel() {
    mutation.clearError();
    setEditing(false);
  }
  function saved(record) {
    cancel();
    setSearch("");
    query.refresh(rows => rdvUrbMergeSavedRow(rows, record));
  }
  const start = () => setEditing(true);
  useRdvCaptureShortcuts({
    scope: "business.list", busy: mutation.busy,
    onNew: canWrite && !editing ? start : undefined,
    onSave: editing ? () => formRef.current?.requestSubmit() : undefined,
    onCancel: editing ? cancel : undefined,
  });

  const rows=(query.data??[]).filter(row=>
    row.name.toLocaleLowerCase("es-MX").includes(search.toLocaleLowerCase("es-MX")));
  return <RdvUrbWorkspace>
    <header className="flex flex-wrap items-center gap-3 px-3 py-2">
      <h1 className="text-base font-semibold">Negocios</h1>
      <input type="search" aria-label="Buscar negocio" placeholder="Buscar negocio"
        className="w-64 max-w-full" value={search} onChange={e=>setSearch(e.target.value)}/>
      {canWrite && <RdvUrbButton className="ml-auto" disabled={editing} onClick={start}>
        ＋ Nuevo negocio · Alt+N
      </RdvUrbButton>}
    </header>
    {query.loading && <p role="status">Cargando negocios…</p>}
    {query.error && <p role="alert">{query.error} <button onClick={query.reload}>Reintentar</button></p>}
    {mutation.error && <p role="alert" className="px-3 text-danger">{mutation.error}</p>}
    <RdvUrbBusinessForm {...{companyId, rows, editing, formRef, mutation}} onCancel={cancel} onSaved={saved}/>
  </RdvUrbWorkspace>;
}

function RdvUrbBusinessDetail({ company, id, canWrite }) {
  const [date,setDate]=useState(rdvUrbToday);

  const [tab,setTab]=useState("general");
  const [message, setMessage] = useState("");
  const download = useRdvUrbBusinessMutation();
  const query = useRdvUrbBusinessQuery(
    useCallback(async () => {
      const [record, participations, distributions, totals, periods] = await Promise.all([
        service.get(company.id, id),
        service.participations(company.id, id),
        service.distributions(company.id, id),
        service.financialSummary(company.id,id),
        service.periodCloses(company.id,id),
      ]);
      return { record, participations, distributions, totals, periods };
    }, [company.id, id]),
  );
  function rowSaved(participation) {
    setMessage("Registro guardado correctamente.");
    query.refresh(data => {
      if (!participation) return data;
      return {
        ...data,
        participations: rdvUrbMergeSavedRow(data.participations, participation),
      };
    });
  }
  function generalSaved(record) {
    setMessage("Información guardada correctamente.");
    query.refresh(data => ({ ...data, record }));
  }
  if (!query.data && query.loading) return <p role="status">Cargando negocio…</p>;
  if (!query.data && query.error)
    return (
      <section role="alert">
        <p>{query.error}</p>
        <RdvButton onClick={query.reload}>Reintentar</RdvButton>
        <Link to="/negocios" className="ml-4 underline">
          Volver
        </Link>
      </section>
    );
  const { record, participations, distributions, totals, periods } = query.data;
  return <RdvUrbBusinessSheet syncing={query.loading} syncError={query.error} retry={()=>query.refresh()}
    {...{company,id,record,participations,distributions,periods,totals,canWrite,tab,setTab,generalSaved,rowSaved,download,message,date,setDate}}/>;
}
