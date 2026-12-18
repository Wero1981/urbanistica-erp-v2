import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Files, Pencil, UserMinus, UserPlus } from "lucide-react";
import { useRdvUrbAuth } from "../../../../core/auth/hooks/useRdvUrbAuth.js";
import RdvUrbCombobox from "../../../../shared/components/workspace/RdvUrbCombobox.jsx";
import RdvUrbFormSection from "../../../../shared/components/workspace/RdvUrbFormSection.jsx";
import RdvUrbIconButton from "../../../../shared/components/workspace/RdvUrbIconButton.jsx";
import RdvUrbButton from "../../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvDataTable from "../../../../shared/components/tables/RdvDataTable.jsx";
import RdvInput from "../../../../shared/components/ui/RdvInput.jsx";
import RdvUrbCompanyPeopleForm from "./forms/RdvUrbCompanyPeopleForm.jsx";

function rdvUrbPersonName({ person }) {
  return person.person_type === "moral" ? person.business_name : [person.first_name, person.last_name].join(" ");
}

export default function RdvUrbCompanyPeople({ companyId, people, readOnly, busy }) {
  const { role } = useRdvUrbAuth();
  const { partners, representatives, selected, setSelected, modal, setModal, accept, remove } = people;
  const [search, setSearch] = useState("");
  const options = representatives.records.filter(row => !row.removed);
  const members = partners.records.filter(row => !row.removed);
  function samePerson(row, member) {
    return row.sourcePartner === member.id || (member.person.id != null && row.person.id === member.person.id);
  }
  function optionName(row, roleName) {
    return [rdvUrbPersonName(row), row.person.rfc, roleName, row.pending && "Pendiente"].filter(Boolean).join(" · ");
  }
  const choices = options.map(row => ({
    id: row.id,
    name: optionName(row, members.some(member => samePerson(row, member)) ? "Socio y representante legal" : "Representante legal"),
  }));
  if (!readOnly) {
    for (const member of members) {
      if (representatives.records.some(row => samePerson(row, member))) continue;
      choices.push({ id: "partner-" + member.id, member, name: optionName(member, "Socio") });
    }
  }

  function choose(id) {
    if (id == null) return;
    const member = choices.find(item => item.id === id)?.member;
    if (!member) return setSelected(id);
    setModal({
      kind: "representative",
      record: { draft: true, sourcePartner: member.id, person: member.person },
    });
  }

  const representative = options.find(row => row.id === selected) ?? options[0];
  const rows = members.filter(row =>
    [rdvUrbPersonName(row), row.person.rfc].join(" ").toLowerCase().includes(search.trim().toLowerCase()));

  function actions(kind, record) {
    return <span className="inline-flex items-center">
      {kind === "partner" && !record.draft &&
        <Link to={`/datos/socios/${record.id}`} title="Ver información" aria-label="Ver información" className="p-2"><Eye size={16}/></Link>}
      {!readOnly && <RdvUrbIconButton icon={Pencil} label="Editar" disabled={busy}
        onClick={() => setModal({ kind, record })}/>}
      <RdvUrbIconButton icon={Files} label="Consultar documentación" disabled={busy}
        onClick={() => setModal({ kind, record, readOnly: true })}/>
      {!readOnly && (record.draft || role === "administrador") &&
        <RdvUrbIconButton icon={UserMinus} label="Retirar asignación" disabled={busy} onClick={() => remove(kind, record)}/>}
    </span>;
  }

  const columns = [
    { key: "name", header: "Nombre o razón social", render: row => <>{rdvUrbPersonName(row)} {row.pending && <small>· Pendiente</small>}</> },
    { key: "rfc", header: "RFC", render: row => row.person.rfc || "—" },
    { key: "contribution_amount", header: "Aportación", render: row => row.contribution_amount == null ? "—" : "$" + row.contribution_amount },
    { key: "actions", header: "Acciones", render: row => actions("partner", row) },
  ];
  return <>
    <RdvUrbFormSection title="Representante legal">
      {!readOnly && <p className="text-text-muted">Busque un socio por nombre o RFC para asignarlo como representante legal.</p>}
      {representatives.error && <p role="alert">{representatives.error}</p>}
      <div className="flex max-w-3xl flex-wrap items-center gap-1">
        <div className="min-w-[min(100%,16rem)] flex-1">
          <RdvUrbCombobox label="Representante legal" value={representative?.id}
            disabled={busy || representatives.loading || partners.loading}
            options={choices} onChange={choose}/>
        </div>
        {!readOnly && <RdvUrbIconButton icon={UserPlus} label="Registrar representante legal"
          disabled={busy || representatives.loading} onClick={() => setModal({ kind: "representative" })}/>}
        {representative && actions("representative", representative)}
      </div>
      {representative && <p className="text-text-muted">
        {[representative.position, representative.power_deed_number && "Escritura " + representative.power_deed_number,
          representative.powers_description].filter(Boolean).join(" · ")}
      </p>}
    </RdvUrbFormSection>
    <RdvUrbFormSection title="Socios">
      <RdvDataTable compact columns={columns} data={rows} loading={partners.loading} error={partners.error}
        caption="Socios registrados" emptyTitle={search ? "Sin coincidencias" : "Sin socios registrados"}
        toolbar={<>
          <RdvInput aria-label="Buscar socios" type="search" placeholder="Buscar por nombre o RFC"
            value={search} onChange={event => setSearch(event.target.value)} className="sm:max-w-sm"/>
          {!readOnly && <RdvUrbButton title="Agregar socio" disabled={busy || partners.loading}
            onClick={() => setModal({ kind: "partner" })}><UserPlus size={16}/>Agregar socio</RdvUrbButton>}
        </>}/>
    </RdvUrbFormSection>
    {modal && <RdvUrbCompanyPeopleForm {...modal} companyId={companyId} onCancel={() => setModal(null)}
      onAccept={record => { accept(record); if (modal.kind === "partner") setSearch(""); }}/>}
  </>;
}
