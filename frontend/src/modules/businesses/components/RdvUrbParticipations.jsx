import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanAccess, rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import { UserPlus, Pencil, Users } from "lucide-react";
import { useCallback, useState, useRef, useLayoutEffect } from "react";
import { Link } from "react-router-dom";
import { RdvUrbCompanyPeopleForm, rdvUrbCompanyPartnerService } from "../../companies/index.js";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";
import { rdvUrbDisplayDate,rdvUrbStatus } from "../utils/rdvUrbSheet.js";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import RdvUrbParticipationSummary from "./RdvUrbParticipationSummary.jsx";
import RdvUrbAttachment from "../../../shared/components/workspace/RdvUrbAttachment.jsx";
import RdvUrbEditableTable from "../../../shared/components/workspace/RdvUrbEditableTable.jsx";
import RdvUrbIconButton from "../../../shared/components/workspace/RdvUrbIconButton.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbEditableRow from "../../../shared/components/workspace/RdvUrbEditableRow.jsx";
import RdvUrbCombobox from "../../../shared/components/workspace/RdvUrbCombobox.jsx";
import RdvUrbDateInput from "../../../shared/components/workspace/RdvUrbDateInput.jsx";
import RdvUrbPercentageInput from "../../../shared/components/workspace/RdvUrbPercentageInput.jsx";

export default function RdvUrbParticipations({
  companyId,id,canWrite,rows,draft,setDraft,edit,create,cancel,mutation,saved,formRef,
  download,distributions,selecting,setSelecting,date,setDate,revision,lastSaved,
}){
  const { user } = useRdvUrbAuth();
  const visible = rdvUrbCanAccess(user.role, "datos");
  const register = rdvUrbCanWrite(user.role, "datos");
  const partners=useRdvUrbBusinessQuery(useCallback(()=>canWrite && visible?
    rdvUrbCompanyPartnerService.list(companyId):Promise.resolve([]),[companyId,canWrite,visible]));
  const percentage = useRef(null);
  const focusPercentage = useRef(false);
  useLayoutEffect(()=>{
    if(!selecting && focusPercentage.current){
      percentage.current?.focus();
      focusPercentage.current=false;
    }
  },[selecting]);
  const [created,setCreated] = useState([]);
  const records = [...created,...(partners.data??[]).filter(item=>!created.some(row=>row.id===item.id))];
  const options=records.filter(row=>row.is_active!==false).map(({id,person})=>({
    id,name:[person.business_name || [person.first_name,person.last_name].join(" "),person.rfc || "#"+id].join(" · "),
  }));
  const change=key=>value=>setDraft({...draft,[key]:value});
  const closing=draft?.id;
  const affectsDistribution=draft && distributions.some(({period_end})=>
    (rdvUrbStatus(draft,period_end)==="Vigente") !==
    Boolean(closing && rdvUrbStatus(rows.find(row=>row.id===closing),period_end)==="Vigente"));
  function submit(event){
    event.preventDefault();
    if(!draft || affectsDistribution || !draft.partner)return;
    mutation.run(()=>closing?service.close(companyId,id,closing,draft.end_date):
      service.participate(companyId,id,draft),saved);
  }
  function selectCreated(item){
    setCreated(current=>[item,...current]);
    change("partner")(item.id);
    focusPercentage.current=true;
    setSelecting(false);
  }
  const editor = draft && <RdvUrbEditableRow key={closing??"new"} onCancel={cancel}>
            <td>{closing?draft.partner_name:<div className="flex min-w-48 flex-1 items-center gap-1">
              <RdvUrbCombobox label="Socio" options={options} value={draft.partner} onChange={change("partner")}
                createLabel="＋ Registrar socio" onCreate={register ? ()=>setSelecting(true) : undefined}/>
              {register && <button type="button" title="Registrar socio" aria-label="Registrar socio"
                className="shrink-0 rounded border border-border text-primary" onClick={()=>setSelecting(true)}>
                <UserPlus size={16}/>
              </button>}
            </div>}</td>
            <td>{closing?draft.percentage:<RdvUrbPercentageInput ref={percentage} value={draft.percentage??""} onChange={e=>change("percentage")(e.target.value)}/>}</td>
            <td>{closing?rdvUrbDisplayDate(draft.start_date):<RdvUrbDateInput required label="Desde" value={draft.start_date} onChange={change("start_date")}/>}</td>
            <td><RdvUrbDateInput required={Boolean(closing)} label="Hasta" value={draft.end_date} onChange={change("end_date")}/></td>
            <td>{closing?"Cierre":"Nueva"}</td>
            <td>{!closing && <RdvUrbAttachment compact file={draft.agreement} onChange={change("agreement")} label="Acuerdo"/>}</td>
          </RdvUrbEditableRow>;
  return <>
    {selecting && <RdvUrbCompanyPeopleForm kind="partner" companyId={companyId} onCancel={()=>setSelecting(false)} onCreated={selectCreated}/>}
    <div className="flex flex-wrap items-center gap-3 px-3 py-2">
      <RdvSectionHeading icon={Users} shortcut="Alt+2">Participaciones</RdvSectionHeading>
      {visible && canWrite && <RdvUrbButton disabled={Boolean(draft) || mutation.busy} onClick={()=>create("partners")}>
        ＋ Nueva participación · Alt+N / Alt+P
      </RdvUrbButton>}
      <label>Fecha de consulta <RdvUrbDateInput label="Fecha de consulta" value={date} onChange={setDate} required/></label>
      {date?<RdvUrbParticipationSummary key={revision} {...{companyId,id,date}}/>:<span>Indique una fecha válida</span>}
    </div>
    {draft && (closing || affectsDistribution || partners.error) && <div className="px-3 py-1 text-slate-600">
      {closing && "El último día se incluye. Para cambiar el porcentaje, registre otra vigencia después del cierre."}
      {affectsDistribution && <span role="alert" className="text-red-700"> La vigencia afecta un reparto confirmado.</span>}
      {partners.error && <button onClick={partners.reload}>{partners.error} · Reintentar</button>}
    </div>}
    <form ref={formRef} onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <fieldset disabled={mutation.busy} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <RdvUrbEditableTable className="rdv-urb-participations" label="Historial de participaciones" headers={["Socio","%","Desde","Hasta","Estado","Acuerdo","Acciones"]}>
          {draft && !closing && editor}
          {rows.map(row=>{
            if(row.id===closing)return editor;
            const status=date?rdvUrbStatus(row,date):"—";
            return <tr key={row.id} data-saved={row.id===lastSaved}>
              <td>{visible ? <Link className="hover:underline" to={"/datos/socios/"+row.partner}>{row.partner_name}</Link> : row.partner_name}</td>
              <td>{Number(row.percentage)}%</td>
              <td>{rdvUrbDisplayDate(row.start_date)}</td>
              <td>{rdvUrbDisplayDate(row.end_date)||"Sin término"}</td>
              <td className={status==="Vigente"?"text-emerald-700":status==="Futura"?"text-blue-700":"text-slate-500"}>{status}</td>
              <td>{row.agreement_name && <button type="button" disabled={download.busy} onClick={()=>download.run(()=>
                service.download(companyId,id,"participations/"+row.id+"/agreement/",row.agreement_name))}>Descargar</button>}</td>
              <td>{canWrite && <RdvUrbIconButton icon={Pencil} label="Editar fecha de término" disabled={!!draft} onClick={()=>edit(row)}/>}</td>
            </tr>;
          })}
          {!rows.length && !draft && <tr><td colSpan={7}>Sin participaciones</td></tr>}
        </RdvUrbEditableTable>
      </fieldset>
    </form>
  </>;
}
