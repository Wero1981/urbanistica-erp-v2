import { useCallback, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useRdvUrbCompany } from "../../companies/index.js";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import useRdvCaptureShortcuts from "../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbEditableTable from "../../../shared/components/workspace/RdvUrbEditableTable.jsx";
import { rdvUrbMergeSavedRow, rdvUrbToday } from "../utils/rdvUrbSheet.js";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";
import RdvUrbBusinessForm from "../components/RdvUrbBusinessForm.jsx";
import RdvUrbBusinessDistributionForm from "../components/RdvUrbBusinessDistributionForm.jsx";
import RdvUrbBusinessPaymentForm from "../components/RdvUrbBusinessPaymentForm.jsx";
import RdvUrbBusinessResults from "../components/RdvUrbBusinessResults.jsx";
import RdvUrbBusinessSheet from "../components/RdvUrbBusinessSheet.jsx";
export default function RdvUrbBusinessPage({ create = false }) {
  const { activeCompany } = useRdvUrbCompany();
  const { role } = useRdvUrbAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = rdvUrbCanWrite(role);
  if (create && !canWrite) return <Navigate to="/negocios" replace />;
  if (create)
    return (
      <RdvUrbBusinessForm
        key={activeCompany.id}
        company={activeCompany}
        onCancel={() => navigate("/negocios")}
        onSaved={(record) => navigate(`/negocios/${record.id}`)}
      />
    );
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
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const query = useRdvUrbBusinessQuery(
    useCallback(() => service.list(companyId), [companyId]),
  );

  useRdvCaptureShortcuts({
    scope: "business.list",
    onNew: canWrite ? () => navigate("/negocios/nuevo") : undefined,
  });

  const rows=(query.data??[]).filter(row=>
    row.name.toLocaleLowerCase("es-MX").includes(search.toLocaleLowerCase("es-MX")));
  return <RdvUrbWorkspace>
    <header className="flex flex-wrap items-center gap-3 px-3 py-2">
      <h1 className="text-base font-semibold">Negocios</h1>
      <input type="search" aria-label="Buscar negocio" placeholder="Buscar negocio"
        className="w-64 max-w-full" value={search} onChange={e=>setSearch(e.target.value)}/>
      {canWrite && <button className="ml-auto bg-primary text-white" onClick={()=>navigate("/negocios/nuevo")}>
        ＋ Nuevo negocio · Alt+N
      </button>}
    </header>
    {query.loading && <p role="status">Cargando negocios…</p>}
    {query.error && <p role="alert">{query.error} <button onClick={query.reload}>Reintentar</button></p>}
    <RdvUrbEditableTable label="Negocios de la empresa" headers={["Nombre","Tipo de negocio","Empresa","Acciones"]}>
      {rows.map(row=><tr key={row.id}>
        <td>{row.name}</td>
        <td>{row.business_type_name??"Sin tipo asignado"}</td>
        <td>{row.company_name}</td>
        <td><Link className="text-blue-700 underline" to={"/negocios/"+row.id}>Ver información</Link></td>
      </tr>)}
      {query.data && !rows.length && <tr><td colSpan={4}>Sin negocios para mostrar</td></tr>}
    </RdvUrbEditableTable>
  </RdvUrbWorkspace>;
}

function RdvUrbBusinessDetail({ company, id, canWrite }) {
  const [date,setDate]=useState(rdvUrbToday);

  const [tab,setTab]=useState("general");
  const [form, setForm] = useState(null);
  const [financeMode, setFinanceMode] = useState(null);
  const [financeFilters, setFinanceFilters] = useState({});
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
  function saved() {
    setMessage("Registro guardado correctamente.");
    setForm(null);

    query.reload();
    setFinanceMode(null);
  }
  function open(value) {
    setMessage("");
    setFinanceMode(null);
    setForm(value);
  }
  const cancel = () => setForm(null);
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
  if (form && canWrite) {
    const props = {
      companyId: company.id,
      businessId: id,
      onSaved: saved,
      onCancel: cancel,
    };
    if (form.type === "general")
      return (
        <RdvUrbBusinessForm
          company={company}
          record={record}
          onSaved={saved}
          onCancel={cancel}
        />
      );
    if (form.type === "distribution")
      return <RdvUrbBusinessDistributionForm {...props} period={financeFilters} />;
    if (form.type === "payment")
      return (
        <RdvUrbBusinessPaymentForm
          {...props}
          allocation={form.allocation}
          periodEnd={form.periodEnd}
        />
      );
  }
  return <RdvUrbBusinessSheet syncing={query.loading} syncError={query.error} retry={()=>query.refresh()} {...{company,id,record,participations,distributions,periods,totals,canWrite,tab,setTab,open,rowSaved,download,message,financeMode,date,setDate}}>
    <RdvUrbBusinessResults {...{company,id,canWrite,distributions,financeMode,setFinanceMode,financeFilters,setFinanceFilters,open,saved,download}}/>
  </RdvUrbBusinessSheet>;
}
