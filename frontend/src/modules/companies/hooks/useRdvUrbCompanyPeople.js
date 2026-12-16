import { useEffect, useMemo, useRef, useState } from "react";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import useRdvUrbCompanyRecords from "./useRdvUrbCompanyRecords.js";

const RDV_URB_EMPTY_PERSON = {
  person_type: "fisica", first_name: "", last_name: "", business_name: "",
  rfc: "", curp: "", email: "", phone: "", nationality: "Mexicana", notes: "",
};

/** Devuelve el estado inicial según el tipo de relación. */
function rdvUrbCreateEmptyCompanyPersonRecord(kind) {
  return kind === "partner"
    ? { person: RDV_URB_EMPTY_PERSON, contribution_amount: "", start_date: "", end_date: "", notes: "" }
    : { person: RDV_URB_EMPTY_PERSON, position: "Representante legal", powers_description: "", power_deed_number: "", start_date: "", end_date: "", notes: "" };
}

/** Obtiene el nombre visible de una persona física o moral. */
function rdvUrbGetCompanyPersonName(person) {
  return person.person_type === "moral"
    ? person.business_name
    : `${person.first_name} ${person.last_name}`.trim();
}

export default function useRdvUrbCompanyPeople({
  kind, companyId, service, onCreated, onDirty, onBusy, readOnly,
}) {
  const saveLock = useRef(false);
  const { role } = useRdvUrbAuth();
  const { records, loading, error, setError, reload } = useRdvUrbCompanyRecords(onCreated ? null : companyId, service);
  const [form, setForm] = useState(() => rdvUrbCreateEmptyCompanyPersonRecord(kind));
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const partner = kind === "partner";
  const [showForm, setShowForm] = useState(Boolean(onCreated));
  const [search, setSearch] = useState("");
  const [recordSaved, setRecordSaved] = useState(false);
  const plural = partner ? "socios" : "representantes legales";
  const [documentRecord, setDocumentRecord] = useState(null);
  const singular = partner ? "socio" : "representante";

  useEffect(() => { onBusy?.(saving); }, [saving, onBusy]);
  function start() {
    reset();
    setShowForm(true);
  }

  function change(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function changePerson(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      person: { ...current.person, [name]: name === "rfc" || name === "curp" ? value.toUpperCase() : value },
    }));
  }

  function reset() {
    onDirty?.(false);
    setForm(rdvUrbCreateEmptyCompanyPersonRecord(kind));
    setEditingId(null);
    setError("");
    setShowForm(false);
    setDocumentRecord(null);
  }

  function edit(record) {
    setForm({ ...rdvUrbCreateEmptyCompanyPersonRecord(kind), ...record, person: { ...RDV_URB_EMPTY_PERSON, ...record.person } });
    setEditingId(record.id);
    setError("");
    setShowForm(true);
    setDocumentRecord(record);
  }

  async function save() {
    if (readOnly || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError("");
    try {
      const payload = { ...form, person: { ...form.person } };
      for (const key of ["id", "company", "created_at", "updated_at", "is_active", "ownership_percentage"]) delete payload[key];
      delete payload.person.id;
      for (const key of ["contribution_amount", "start_date", "end_date"]) {
        if (key in payload && payload[key] === "") payload[key] = null;
      }
      const savedRecord = editingId
        ? await service.update(companyId, editingId, payload)
        : await service.create(companyId, payload);
      if (onCreated && !editingId) {
        onCreated(savedRecord);
        return;
      }
      await reload();
      reset();
      setRecordSaved(true);
      setDocumentRecord(savedRecord);

    } catch (requestError) {
      setError(rdvUrbApiError(requestError));
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    if (!query) return records;
    return records.filter((record) => (
      rdvUrbGetCompanyPersonName(record.person).toLocaleLowerCase("es-MX").includes(query)
      || String(record.person.rfc ?? "").toLocaleLowerCase("es-MX").includes(query)
    ));
  }, [records, search]);

  async function remove(id) {
    if (saving || role !== "administrador") return;
    if (!window.confirm(`¿Desea eliminar este ${singular}?`)) return;
    setSaving(true);
    try {
      await service.remove(companyId, id);
      if (editingId === id || documentRecord?.id === id) reset();
      await reload();
    } catch (requestError) {
      setError(rdvUrbApiError(requestError));
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  function changeDate(name, value) {
    setForm(current => ({ ...current, [name]: value }));
  }

  return {
    role, form, editingId, saving, partner, showForm, search, setSearch,
    recordSaved, plural, singular, documentRecord, setDocumentRecord, error,
    filteredRecords, loading, start, change, changePerson, changeDate, reset,
    edit, save, remove, displayName: rdvUrbGetCompanyPersonName,
  };
}
