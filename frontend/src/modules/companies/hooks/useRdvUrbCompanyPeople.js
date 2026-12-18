import { useRef, useState } from "react";
import useRdvUrbCompanyRecords from "./useRdvUrbCompanyRecords.js";
import { rdvUrbCompanyRelationService, rdvUrbCompanyDataService, rdvUrbCompanyDocumentService } from "../services/rdvUrbCompanyDataService.js";
import { rdvUrbCommitCompanyDocuments } from "../utils/rdvUrbCommitCompanyDocuments.js";

export default function useRdvUrbCompanyPeople(companyId) {
  const partners = useRdvUrbCompanyRecords(companyId, rdvUrbCompanyDataService.partners);
  const representatives = useRdvUrbCompanyRecords(companyId, rdvUrbCompanyDataService.representatives);
  const sequence = useRef(0);
  const pending = [
    ...partners.records.filter(row => row.pending).map(row => ({ ...row, kind: "partner" })),
    ...representatives.records.filter(row => row.pending).map(row => ({ ...row, kind: "representative" })),
  ];
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);

  function collection(kind) {
    return kind === "partner" ? partners : representatives;
  }

  function replace(kind, id, next) {
    collection(kind).setRecords(rows => {
      const others = rows.filter(row => row.id !== id);
      return next ? [next, ...others] : others;
    });
    if (kind === "representative") setSelected(next?.id ?? null);
  }

  function syncPerson(kind, previous, record) {
    const other = kind === "partner" ? representatives : partners;
    other.setRecords(rows => rows.map(row => {
      const linked = previous?.person?.id != null && row.person?.id === previous.person.id;
      const fromDraft = kind === "partner" && row.sourcePartner === previous?.id && previous?.id != null;
      if (!linked && !fromDraft) return row;
      const next = { ...row, person: record.person };
      if (fromDraft) next.sourcePartner = record.id;
      if (row.persisted) next.persisted = { ...row.persisted, person: record.person };
      return next;
    }));
  }

  function accept(record) {
    const id = record.id ?? `draft-${++sequence.current}`;
    const next = { ...record, id };
    replace(modal.kind, id, next);
    if (modal.record) syncPerson(modal.kind, modal.record, next);
    setModal(null);
  }

  function remove(kind, row) {
    if (kind === "partner" && representatives.records.some(item => item.sourcePartner === row.id)) {
      window.alert("Retire primero la asignación pendiente de representante legal.");
      return;
    }
    if (!window.confirm("¿Retirar esta asignación? La persona registrada se conservará.")) return;
    replace(kind, row.id, row.draft ? null : { id: row.id, person: row.person, pending: true, removed: true });
  }

  // Cada respuesta confirmada sustituye al borrador antes de intentar el siguiente archivo.
  async function commit() {
    // Los socios nuevos se confirman antes de sus representaciones.
    const identities = new Map(partners.records.map(row => [row.id, row.person?.id]));
    for (const item of pending) {
      const { kind, id, removed, draft, fields, person, files = [] } = item;
      const service = rdvUrbCompanyRelationService(kind);
      if (removed) {
        await service.remove(companyId, id);
        replace(kind, id, null);
        continue;
      }
      const identity = item.sourcePartner != null ? { person_id: identities.get(item.sourcePartner) } : { person };
      const record = draft ? await service.create(companyId, { ...fields, ...identity })
        : fields ? await service.update(companyId, id, fields) : item;
      if (draft && kind === "partner") {
        identities.set(id, record.person.id);
        syncPerson(kind, item, record);
      }
      let remaining = files;
      function checkpoint(previousId) {
        replace(kind, previousId, { ...record, fields: null, files: remaining, pending: remaining.length > 0 });
      }
      checkpoint(id);
      await rdvUrbCommitCompanyDocuments({
        companyId, service: rdvUrbCompanyDocumentService, removals: [],
        pending: files.map(file => ({ ...file, [kind]: record.id })),
        onCreated(file) {
          remaining = remaining.filter(other => other.document_type !== file.document_type);
          checkpoint(record.id);
        },
      });
    }
  }

  return {
    partners, representatives, selected, setSelected, modal, setModal,
    accept, remove, commit, dirty: pending.length > 0,
  };
}
