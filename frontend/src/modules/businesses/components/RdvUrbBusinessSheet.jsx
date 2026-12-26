import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanAccess } from "../../../core/permissions/RDV_URB_ROLES.js";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import "./rdv-urb-business.css";
import { useState,useRef,useCallback,useLayoutEffect } from "react";
import { Link,useNavigate } from "react-router-dom";
import { ArrowLeft,Pencil,FileText,Users,TrendingUp,TrendingDown } from "lucide-react";
import useRdvCaptureShortcuts from "../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import useRdvUrbSheetNavigation from "../hooks/useRdvUrbSheetNavigation.js";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import { rdvUrbMoney,rdvUrbToday,rdvUrbMergeSavedRow } from "../utils/rdvUrbSheet.js";
import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbBottomTabs from "../../../shared/components/workspace/RdvUrbBottomTabs.jsx";
import RdvUrbPageHeader from "../../../shared/components/workspace/RdvUrbPageHeader.jsx";
import RdvUrbIconButton from "../../../shared/components/workspace/RdvUrbIconButton.jsx";
import RdvUrbStatusBar from "../../../shared/components/workspace/RdvUrbStatusBar.jsx";
import RdvUrbParticipations from "./RdvUrbParticipations.jsx";
import RdvUrbBusinessForm from "./RdvUrbBusinessForm.jsx";
import RdvUrbMovements from "./RdvUrbMovements.jsx";

export default function RdvUrbBusinessSheet({
  company,id,record,participations,distributions,periods,totals,canWrite:businessWrite,finance,financeOnly,financeWrite,tab,setTab,
  generalSaved,rowSaved,download,message,date,setDate,syncError,retry,syncing,
}) {
  const navigate=useNavigate();
  const { user } = useRdvUrbAuth();
  const base = financeOnly ? "/finanzas" : "/negocios";
  const showProperties = rdvUrbCanAccess(user.role, "propiedades");
  const showPartners = rdvUrbCanAccess(user.role, "datos");
  const canEdit = key => ["income", "expense"].includes(key) ? financeWrite : !financeOnly && businessWrite;
  const canWrite = canEdit(tab);
  const [filters,setFilters]=useState({income:{},expense:{}});
  const movements=useRdvUrbBusinessQuery(useCallback(
    ()=>finance ? service.movements(company.id,id) : Promise.resolve([]),[company.id,id,finance],
  ));
  const [revision,setRevision]=useState(0);
  const [draft,setDraft]=useState(null);
  const [catalog,setCatalog]=useState(false);
  const [selecting,setSelecting]=useState(false);
  const formRef=useRef(null);
  const [lastSaved,setLastSaved]=useState(null);
  const refreshing=tab==="partners"?syncing:movements.loading;
  useLayoutEffect(()=>{
    if(!lastSaved || refreshing)return;
    formRef.current?.querySelector('tr[data-saved="true"]')?.scrollIntoView({block:"nearest"});
  },[lastSaved,refreshing]);
  const mutation=useRdvUrbBusinessMutation();
  const tabs=[
    {key:"general",icon:FileText,label:"Información"},
    {key:"partners",icon:Users,label:"Participaciones"},
    {key:"income",icon:TrendingUp,label:"Ingresos",total:rdvUrbMoney(totals.income),color:"text-emerald-700"},
    {key:"expense",icon:TrendingDown,label:"Gastos",total:rdvUrbMoney(totals.expenses),color:"text-red-700"},
  ].filter(item => ["income", "expense"].includes(item.key) ? finance : !financeOnly);
  const blocked=selecting;
  const canLeave=useRdvUrbSheetNavigation({
    enabled:(businessWrite || financeWrite) && !blocked && !mutation.busy,
    dirty:Boolean(draft || blocked),busy:mutation.busy,create,
  });
  function edit(next){
    setLastSaved(null);
    mutation.clearError();
    setDraft(next);
  }
  function change(next){
    if(!tabs.some(item=>item.key===next) || blocked || !canLeave())return false;
    edit(null);
    setCatalog(false);
    setTab(next);
    return true;
  }
  function create(next){
    if(!canEdit(next) || (next==="partners" && !showPartners))return;
    if(next==="general"){
      if(canLeave())navigate("/negocios",{state:{newBusiness:true}});
      return;
    }
    if(!change(next))return;
    setRevision(value=>value+1);
    edit(next==="partners"?{start_date:rdvUrbToday()}:{date:rdvUrbToday(),payment_method:"transfer"});
  }
  const cancel=()=>edit(null);
  function saved(row,cancelled){
    cancel();
    setLastSaved(row.id);
    if(tab==="general"){
      generalSaved(row);
      return;
    }
    if(tab==="partners"){
      setRevision(value=>value+1);
      rowSaved(row);
      return;
    }
    movements.refresh(rows=>rdvUrbMergeSavedRow(
      cancelled ? rdvUrbMergeSavedRow(rows,cancelled) : rows, row,
    ));
    rowSaved();
  }
  useRdvCaptureShortcuts({
    scope:"business.sheet",sections:tabs,onSection:change,busy:blocked || mutation.busy,
    onNew:canWrite && !draft ? () => {
      if(catalog) edit({kind:tab,is_active:true});
      else create(tab);
    } : undefined,
    onSave:draft?()=>formRef.current?.requestSubmit():undefined,
    onCancel:draft?cancel:()=>navigate(base),
  });
  const common={companyId:company.id,id,canWrite,draft,setDraft,edit,create,cancel,mutation,
    saved,formRef,download,distributions,revision,lastSaved};
  const properties=showProperties && !financeOnly ? record.properties.map(property=>
    <Link className="text-blue-700 underline" key={property} to={"/propiedades/inmuebles/"+property}>Inmueble #{property}</Link>) : [];
  return <RdvUrbWorkspace>
    <RdvUrbPageHeader
      title={<>
        <Link to={base} title={financeOnly ? "Volver a Finanzas" : "Volver a negocios"}><ArrowLeft size={16}/></Link>
        <span className="truncate">{record.name}</span>
        {!financeOnly && businessWrite && <RdvUrbIconButton label="Editar información" icon={Pencil} disabled={blocked || mutation.busy || (tab==="general" && Boolean(draft))}
          onClick={()=>{if(change("general"))edit(record);}}/>}
      </>}
      description={financeOnly ? "Finanzas" : <div className="flex items-center gap-3">
        <span>{record.business_type_name??"Sin tipo"}</span>
        {showProperties && <div className="flex gap-2 overflow-x-auto whitespace-nowrap">{properties.length?properties:"Sin inmuebles"}</div>}
        <span className="truncate">{record.company_name}</span>
      </div>}
    />
    {syncError && <p role="alert" className="bg-amber-50 px-3">
      No se pudo actualizar el negocio. {syncError} <button onClick={retry}>Reintentar</button>
    </p>}
    {(mutation.error || download.error) && <p role="alert" className="bg-red-50 px-3 py-1 text-red-800">{mutation.error || download.error}</p>}
    <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
    {tab==="general" && draft && <RdvUrbBusinessForm companyId={company.id} record={draft} editing
      formRef={formRef} mutation={mutation} onSaved={saved} onCancel={cancel}/>}
    {tab==="general" && !draft && <section className="overflow-auto flex-1">
      <RdvSectionHeading icon={FileText} shortcut="Alt+1">Información del negocio</RdvSectionHeading>
      <dl>{[["Nombre",record.name],["Tipo de negocio",record.business_type_name],["Empresa",record.company_name],
        ["Inmuebles relacionados",properties.length?<div className="flex flex-wrap gap-3">{properties}</div>:"Sin inmuebles"]]
        .map(([label,value])=><div key={label} className="grid min-h-8 grid-cols-[minmax(8rem,20%)_1fr] border-b border-border">
          <dt className="border-r border-border bg-slate-50 px-3 py-2 font-medium">{label}</dt>
          <dd className="break-words px-3 py-2">{value??"—"}</dd>
        </div>)}</dl>
    </section>}
    {tab==="partners" && <RdvUrbParticipations {...common} rows={participations} date={date} setDate={setDate} {...{selecting,setSelecting}}/>}
    {["income","expense"].includes(tab) && <RdvUrbMovements key={tab} catalog={catalog} setCatalog={setCatalog} onCancelled={retry} {...common} kind={tab} movements={movements} filters={filters[tab]} setFilters={next=>setFilters(current=>({...current,[tab]:next}))} properties={record.properties} periods={periods}/>}
    </div>
    <RdvUrbBottomTabs items={tabs} value={tab} onChange={key=>{if(tab!==key)change(key);}}/>
    <RdvUrbStatusBar actions={finance ? "Utilidad neta "+rdvUrbMoney(totals.net) : null}>
      {mutation.busy?"Guardando…":draft?"Ctrl+Enter · Guardar fila     Esc · Cancelar":message || (finance ? "Totales acumulados del negocio · MXN" : "")}
    </RdvUrbStatusBar>
  </RdvUrbWorkspace>;
}
