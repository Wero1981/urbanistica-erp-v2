import { useRef, useState } from "react";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import useRdvUrbCompanyDocuments from "./useRdvUrbCompanyDocuments.js";
import { rdvUrbCompanyRelationService } from "../services/rdvUrbCompanyDataService.js";

const RDV_URB_PERSON = {
  person_type: "fisica", first_name: "", last_name: "", business_name: "",
  rfc: "", curp: "", email: "", phone: "", nationality: "Mexicana", notes: "",
};

export default function useRdvUrbCompanyPerson({ companyId, kind, record, onCreated, onAccept, readOnly }) {
  const partner = kind === "partner";
  const defaults = {
    start_date: "", end_date: "", notes: "",
    ...(partner ? { contribution_amount: "" } :
      { position: "Representante legal", powers_description: "", power_deed_number: "" }),
  };
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, record?.[key] ?? value])),
    person: { ...RDV_URB_PERSON, ...record?.person },
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(record?.draft ? null : record?.persisted ?? record);
  const lock = useRef(false);
  const relationId = saved?.id ?? "draft";
  const representativeId = partner ? null : relationId;
  const partnerId = partner ? relationId : null;
  const documents = useRdvUrbCompanyDocuments(companyId, representativeId, readOnly, true, partnerId, record?.files);
  const service = rdvUrbCompanyRelationService(kind);

  function changeDate(name, value) {
    setForm(current => ({ ...current, [name]: value }));
  }

  function change(event) {
    changeDate(event.target.name, event.target.value);
  }

  function changePerson(event) {
    const { name, value } = event.target;
    setForm(current => ({
      ...current, person: { ...current.person, [name]: ["rfc", "curp"].includes(name) ? value.toUpperCase() : value },
    }));
  }

  async function save(event) {
    event.preventDefault();
    if (readOnly || lock.current || documents.busy || documents.loading || documents.error) return;
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setError("La fecha de término no puede ser anterior al inicio.");
      return;
    }
    const fields = Object.fromEntries(Object.keys(defaults).map(key => [
      key, form[key] === "" && ["start_date", "end_date", "contribution_amount"].includes(key) ? null : form[key],
    ]));
    const person = Object.fromEntries(Object.keys(RDV_URB_PERSON).map(key => [key, (form.person[key] ?? "").trim()]));
    if (!record?.sourcePartner && (person.person_type === "moral" ? !person.business_name : !person.first_name || !person.last_name)) {
      setError("Complete el nombre de la persona o la razón social.");
      return;
    }
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      if (!saved && !onCreated) {
        // Datos necesita crear la persona y la relación en una sola solicitud.
        return onAccept({ id: record?.id, draft: true, pending: true,
          ...fields, fields, sourcePartner: record?.sourcePartner, person: record?.sourcePartner ? record.person : person, files: documents.pending });
      }
      let result = saved;
      if (!result) {
        result = await service.create(companyId, { person, ...fields });
      } else {
        const changes = {};
        if (Object.keys(person).some(key => person[key] !== result.person[key])) changes.person = person;
        if (onCreated) Object.assign(changes, fields);
        if (Object.keys(changes).length) result = await service.update(companyId, result.id, changes);
      }
      setSaved(result);
      await documents.commit({ [kind]: result.id });
      if (onCreated) return onCreated(result);
      const pending = Object.keys(fields).some(key => String(fields[key] ?? "") !== String(result[key] ?? ""));
      onAccept({ ...result, ...fields, persisted: pending ? result : null, pending, fields: pending ? fields : null, files: [] });
    } catch (err) {
      setError(rdvUrbApiError(err));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return { form, saving, error, documents, partnerId, representativeId, change, changePerson, changeDate, save };
}
