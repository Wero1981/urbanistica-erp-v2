/** Formulario reutilizable para socios y representantes legales. */

import { Link } from "react-router-dom";
import { useMemo, useRef, useState } from "react";
import useRdvCaptureShortcuts from "../../../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import RdvUrbCompanyDocuments from "../RdvUrbCompanyDocuments.jsx";

import { rdvUrbApiError } from "../../../../../core/http/rdvUrbApiClient.js";
import { useRdvUrbAuth } from "../../../../../core/auth/hooks/useRdvUrbAuth.js";
import useRdvUrbCompanyRecords from "../../../hooks/useRdvUrbCompanyRecords.js";
import RdvDataTable from "../../../../../shared/components/tables/RdvDataTable.jsx";
import RdvForm from "../../../../../shared/components/ui/RdvForm.jsx";
import RdvFormField from "../../../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../../../shared/components/ui/RdvSelect.jsx";
import RdvTextarea from "../../../../../shared/components/ui/RdvTextarea.jsx";

const RDV_URB_EMPTY_PERSON = {
  person_type: "fisica", first_name: "", last_name: "", business_name: "",
  rfc: "", curp: "", email: "", phone: "", nationality: "Mexicana", notes: "",
};

/** Devuelve el estado inicial según el tipo de relación. */
function rdvUrbCreateEmptyCompanyPersonRecord(kind) {
  return kind === "partner"
    ? { person: RDV_URB_EMPTY_PERSON, ownership_percentage: "", contribution_amount: "", start_date: "", end_date: "", notes: "" }
    : { person: RDV_URB_EMPTY_PERSON, position: "Representante legal", powers_description: "", power_deed_number: "", start_date: "", end_date: "", notes: "" };
}

/** Obtiene el nombre visible de una persona física o moral. */
function rdvUrbGetCompanyPersonName(person) {
  return person.person_type === "moral"
    ? person.business_name
    : `${person.first_name} ${person.last_name}`.trim();
}

/**
 * Administra múltiples socios o representantes de una empresa.
 *
 * @param {Object} props
 * @param {"partner"|"representative"} props.kind - Tipo de relación.
 * @param {number|string} props.companyId - Empresa activa.
 * @param {Object} props.service - Servicio CRUD.
 * @param {() => void} props.onComplete - Avanza después de guardar.
 * @param {() => void} props.onCancel - Cancela la captura.
 */
export default function RdvUrbCompanyPeopleForm({ kind, companyId, service, onComplete, onSelected, onCancel }) {
  const captureRef = useRef(null);
  const saveLock = useRef(false);
  const { role } = useRdvUrbAuth();
  const { records, loading, error, setError, reload } = useRdvUrbCompanyRecords(companyId, service);
  const [form, setForm] = useState(() => rdvUrbCreateEmptyCompanyPersonRecord(kind));
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const partner = kind === "partner";
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [recordSaved, setRecordSaved] = useState(false);
  const plural = partner ? "socios" : "representantes legales";
  const [documentRecord, setDocumentRecord] = useState(null);
  const singular = partner ? "socio" : "representante";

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
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError("");
    try {
      const payload = { ...form, person: { ...form.person } };
      for (const key of ["id", "company", "created_at", "updated_at", "is_active"]) delete payload[key];
      delete payload.person.id;
      for (const key of ["ownership_percentage", "contribution_amount", "start_date", "end_date"]) {
        if (key in payload && payload[key] === "") payload[key] = null;
      }
      const savedRecord = editingId
        ? await service.update(companyId, editingId, payload)
        : await service.create(companyId, payload);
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

  const columns = [
    {
      key: "name",
      header: "Nombre/Razón social",
      render: (record) => rdvUrbGetCompanyPersonName(record.person),
    },
    {
      key: "rfc",
      header: "RFC",
      render: (record) => record.person.rfc || "—",
    },
    partner
      ? { key: "ownership_percentage", header: "Participación (%)" }
      : { key: "position", header: "Cargo" },
    {
      key: "actions",
      header: "Acciones",
      render: (record) => (
        <div className="flex gap-2">
          <button type="button" disabled={saving} onClick={() => edit(record)} className="rounded-lg border px-3 py-1.5 text-sm">
            Editar
          </button>
          {partner && <Link to={`/datos/socios/${record.id}`} className="rounded-lg border px-3 py-1.5 text-sm">Ver información</Link>}
          {onSelected && <button type="button" disabled={saving} onClick={() => onSelected(record)} className="rounded-lg border px-3 py-1.5 text-sm">Seleccionar</button>}
          <button
            type="button"
            disabled={saving}
            onClick={() => { reset(); setDocumentRecord(record); }}
            className="rounded-lg border px-3 py-1.5 text-sm"
          >
            Documentos
          </button>
          <button
            type="button"
            onClick={() => remove(record.id)}
            disabled={saving || role !== "administrador"}
            title={role !== "administrador" ? `Sólo el administrador puede eliminar ${plural}.` : undefined}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Eliminar
          </button>
        </div>
      ),
    },
  ];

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

  useRdvCaptureShortcuts({ scope: `people.${kind}`, busy: saving, onNew: () => { reset(); setShowForm(true); }, onSave: showForm ? () => captureRef.current?.querySelector("form")?.requestSubmit() : undefined, onCancel: showForm ? reset : onCancel });

  return (
    <div ref={captureRef} className="space-y-8">
      <RdvDataTable
          columns={columns}
          data={filteredRecords}
          caption={partner ? "Socios registrados" : "Representantes legales registrados"}
          loading={loading}
          error={error}
          emptyTitle={search ? `No se encontraron ${plural}` : `No hay ${plural} registrados`}
          emptyDescription={search ? "Pruebe con otro nombre o RFC." : `Use Agregar ${singular} para capturar el primero.`}
          toolbar={(
            <>
              <RdvInput
                id={`${kind}-search`}
                aria-label={`Buscar ${plural} por nombre o RFC`}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por nombre o RFC"
                className="sm:max-w-sm"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  reset();
                  setShowForm(true);
                }}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white"
              >
                {`Agregar ${recordSaved ? "otro " : ""}${singular}`}
              </button>
            </>
          )}
        />

      {showForm && <RdvForm
        title={`${editingId ? "Editar" : "Agregar"} ${singular}`}
        description="Capture los datos personales y los detalles de la relación empresarial."
        onSubmit={save}
        onCancel={reset}
        saving={saving}
        submitLabel={partner ? (editingId ? "Guardar socio" : "Agregar socio") : `${editingId ? "Guardar" : "Agregar"} representante`}
      >
        <div className="grid gap-6 md:grid-cols-2">
          <RdvFormField id={`${kind}-person-type`} label="Tipo de persona" required>
            <RdvSelect id={`${kind}-person-type`} name="person_type" value={form.person.person_type} onChange={changePerson} disabled={saving} required options={[
              { value: "fisica", label: "Persona física" },
              { value: "moral", label: "Persona moral" },
            ]} />
          </RdvFormField>
          {form.person.person_type === "fisica" ? (
            <>
              <RdvFormField id={`${kind}-first-name`} label="Nombre(s)" required>
                <RdvInput id={`${kind}-first-name`} name="first_name" value={form.person.first_name} onChange={changePerson} disabled={saving} required />
              </RdvFormField>
              <RdvFormField id={`${kind}-last-name`} label="Apellidos" required>
                <RdvInput id={`${kind}-last-name`} name="last_name" value={form.person.last_name} onChange={changePerson} disabled={saving} required />
              </RdvFormField>
              <RdvFormField id={`${kind}-curp`} label="CURP">
                <RdvInput id={`${kind}-curp`} name="curp" value={form.person.curp} onChange={changePerson} disabled={saving} maxLength={18} />
              </RdvFormField>
            </>
          ) : (
            <RdvFormField id={`${kind}-business-name`} label="Razón social" required>
              <RdvInput id={`${kind}-business-name`} name="business_name" value={form.person.business_name} onChange={changePerson} disabled={saving} required />
            </RdvFormField>
          )}
          <RdvFormField id={`${kind}-rfc`} label="RFC">
            <RdvInput id={`${kind}-rfc`} name="rfc" value={form.person.rfc} onChange={changePerson} disabled={saving} maxLength={13} />
          </RdvFormField>
          <RdvFormField id={`${kind}-nationality`} label="Nacionalidad">
            <RdvInput id={`${kind}-nationality`} name="nationality" value={form.person.nationality} onChange={changePerson} disabled={saving} />
          </RdvFormField>
          <RdvFormField id={`${kind}-email`} label="Correo electrónico">
            <RdvInput id={`${kind}-email`} name="email" type="email" value={form.person.email} onChange={changePerson} disabled={saving} />
          </RdvFormField>
          <RdvFormField id={`${kind}-phone`} label="Teléfono">
            <RdvInput id={`${kind}-phone`} name="phone" value={form.person.phone} onChange={changePerson} disabled={saving} />
          </RdvFormField>

          {partner ? (
            <>
              <RdvFormField id="partner-percentage" label="Participación en la empresa (%)">
                <RdvInput id="partner-percentage" name="ownership_percentage" type="number" min="0.01" max="100" step="0.01" value={form.ownership_percentage ?? ""} onChange={change} disabled={saving} />
              </RdvFormField>
              <RdvFormField id="partner-contribution" label="Aportación de capital">
                <RdvInput id="partner-contribution" name="contribution_amount" type="number" min="0" step="0.01" value={form.contribution_amount} onChange={change} disabled={saving} />
              </RdvFormField>
            </>
          ) : (
            <>
              <RdvFormField id="representative-position" label="Cargo" required>
                <RdvInput id="representative-position" name="position" value={form.position} onChange={change} disabled={saving} required />
              </RdvFormField>
              <RdvFormField id="representative-deed" label="Escritura del poder">
                <RdvInput id="representative-deed" name="power_deed_number" value={form.power_deed_number} onChange={change} disabled={saving} />
              </RdvFormField>
              <div className="md:col-span-2">
                <RdvFormField id="representative-powers" label="Facultades otorgadas">
                  <RdvTextarea id="representative-powers" name="powers_description" value={form.powers_description} onChange={change} disabled={saving} rows={3} />
                </RdvFormField>
              </div>
            </>
          )}

          <RdvFormField id={`${kind}-start-date`} label="Fecha de inicio">
            <RdvInput id={`${kind}-start-date`} name="start_date" type="date" value={form.start_date ?? ""} onChange={change} disabled={saving} />
          </RdvFormField>
          <RdvFormField id={`${kind}-end-date`} label="Fecha de término">
            <RdvInput id={`${kind}-end-date`} name="end_date" type="date" value={form.end_date ?? ""} onChange={change} disabled={saving} />
          </RdvFormField>
          <div className="md:col-span-2">
            <RdvFormField id={`${kind}-notes`} label="Notas">
              <RdvTextarea id={`${kind}-notes`} name="notes" value={form.notes} onChange={change} disabled={saving} rows={3} />
            </RdvFormField>
          </div>
        </div>
      </RdvForm>}

      {documentRecord && (
        <section className="rounded-xl border border-slate-200 p-4" aria-label={`Documentos del ${singular}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Documentos de {rdvUrbGetCompanyPersonName(documentRecord.person)}</h2>
            <button type="button" onClick={() => setDocumentRecord(null)} className="rounded-lg border px-3 py-1.5 text-sm">Cerrar documentos</button>
          </div>
          <RdvUrbCompanyDocuments key={documentRecord.id} companyId={companyId} representativeId={partner ? null : documentRecord.id} partnerId={partner ? documentRecord.id : null} />
        </section>
      )}

      {documentRecord && onSelected && <button type="button" disabled={saving} onClick={() => onSelected(documentRecord)} className="rounded-xl bg-slate-900 px-5 py-2 text-white">Regresar con este socio seleccionado</button>}
      {onCancel && <button type="button" onClick={onCancel} disabled={saving} className="underline">Volver a la participación</button>}
      {onComplete && (
        <div className="flex justify-end border-t border-slate-200 pt-6">
          <button
            type="button"
            onClick={onComplete}
            disabled={saving}
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            Continuar
          </button>
        </div>
      )}
    </div>
  );
}
