import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Files, Pencil, UserMinus, UserPlus, Users, Scale } from "lucide-react";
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
  const { partners, representatives, modal, setModal, accept, remove } = people;
  const [search, setSearch] = useState("");
  const [representativeSearch, setRepresentativeSearch] = useState("");
  const options = representatives.records.filter(row => !row.removed);
  const members = partners.records.filter(row => !row.removed);
  function samePerson(row, member) {
    return row.sourcePartner === member.id || (member.person.id != null && row.person.id === member.person.id);
  }
  const choices = members
    .filter(member => !representatives.records.some(row => samePerson(row, member)))
    .map(member => ({
      id: member.id,
      name: [rdvUrbPersonName(member), member.person.rfc, member.pending && "Pendiente"].filter(Boolean).join(" · "),
    }));

  function choose(id) {
    const member = members.find(row => row.id === id);
    if (!member) return;
    setModal({
      kind: "representative",
      record: { draft: true, sourcePartner: member.id, person: member.person },
    });
  }

  function matches(row, query) {
    const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    return normalize([rdvUrbPersonName(row), row.person.rfc].join(" ")).includes(normalize(query.trim()));
  }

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

  const personColumns = [
    { key: "name", header: "Nombre o razón social", render: row => <>{rdvUrbPersonName(row)} {row.pending && <small>· Pendiente</small>}</> },
    { key: "rfc", header: "RFC", render: row => row.person.rfc || "—" },
  ];
  const representativeColumns = [
    ...personColumns,
    { key: "position", header: "Cargo" },
    { key: "power_deed_number", header: "Escritura del poder", render: row => row.power_deed_number || "—" },
    { key: "powers_description", header: "Facultades", className: "whitespace-pre-wrap sm:max-w-sm", render: row => row.powers_description || "—" },
    { key: "actions", header: "Acciones", render: row => actions("representative", row) },
  ];
  const columns = [
    ...personColumns,
    { key: "contribution_amount", header: "Aportación", render: row => row.contribution_amount == null ? "—" : "$" + row.contribution_amount },
    { key: "actions", header: "Acciones", render: row => actions("partner", row) },
  ];
  return <>
    <RdvUrbFormSection title="Representantes legales" icon={Scale} shortcut="Alt+2">
      <RdvDataTable compact columns={representativeColumns} data={options.filter(row => matches(row, representativeSearch))}
        loading={representatives.loading} error={representatives.error} caption="Representantes legales registrados"
        emptyTitle={representativeSearch ? "Sin coincidencias" : "Sin representantes legales registrados"}
        toolbar={<>
          <RdvInput aria-label="Buscar representantes legales" type="search" placeholder="Buscar por nombre o RFC"
            value={representativeSearch} onChange={event => setRepresentativeSearch(event.target.value)} className="sm:max-w-sm"/>
          {!readOnly && <RdvUrbButton disabled={busy || representatives.loading}
            onClick={() => setModal({ kind: "representative" })}><UserPlus size={16}/>Agregar representante legal</RdvUrbButton>}
        </>}/>
      {!readOnly && choices.length > 0 && <div className="flex max-w-3xl flex-wrap items-center gap-2">
        <span>Asignar un socio como representante legal</span>
        <div className="min-w-[min(100%,16rem)] flex-1">
          <RdvUrbCombobox label="Socio por nombre o RFC" disabled={busy || representatives.loading || partners.loading}
            options={choices} onChange={choose}/>
        </div>
      </div>}
    </RdvUrbFormSection>
    <RdvUrbFormSection title="Socios" icon={Users}>
      <RdvDataTable compact columns={columns} data={members.filter(row => matches(row, search))} loading={partners.loading} error={partners.error}
        caption="Socios registrados" emptyTitle={search ? "Sin coincidencias" : "Sin socios registrados"}
        toolbar={<>
          <RdvInput aria-label="Buscar socios" type="search" placeholder="Buscar por nombre o RFC"
            value={search} onChange={event => setSearch(event.target.value)} className="sm:max-w-sm"/>
          {!readOnly && <RdvUrbButton title="Agregar socio" disabled={busy || partners.loading}
            onClick={() => setModal({ kind: "partner" })}><UserPlus size={16}/>Agregar socio</RdvUrbButton>}
        </>}/>
    </RdvUrbFormSection>
    {modal && <RdvUrbCompanyPeopleForm {...modal} companyId={companyId} onCancel={() => setModal(null)}
      onAccept={record => { accept(record); if (modal.kind === "partner") setSearch(""); else setRepresentativeSearch(""); }}/>}
  </>;
}
