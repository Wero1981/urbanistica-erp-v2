import useRdvUrbCompanyPeople from "../../../hooks/useRdvUrbCompanyPeople.js";
/** Formulario reutilizable para socios y representantes legales. */

import { Link } from "react-router-dom";
import RdvUrbField from "../../../../../shared/components/workspace/RdvUrbField.jsx";
import { useRef } from "react";
import useRdvCaptureShortcuts from "../../../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import RdvUrbCompanyDocuments from "../RdvUrbCompanyDocuments.jsx";

import RdvDataTable from "../../../../../shared/components/tables/RdvDataTable.jsx";
import RdvForm from "../../../../../shared/components/ui/RdvForm.jsx";
import RdvFormField from "../../../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../../../shared/components/ui/RdvSelect.jsx";
import RdvTextarea from "../../../../../shared/components/ui/RdvTextarea.jsx";

/**
 * Administra múltiples socios o representantes de una empresa.
 *
 * @param {Object} props
 * @param {"partner"|"representative"} props.kind - Tipo de relación.
 * @param {number|string} props.companyId - Empresa activa.
 * @param {Object} props.service - Servicio CRUD.
 * @param {(record: object) => void} [props.onCreated] - Abre solo el alta y devuelve el registro guardado.
 * @param {() => void} props.onComplete - Avanza después de guardar.
 * @param {() => void} props.onCancel - Cancela la captura.
 */
export default function RdvUrbCompanyPeopleForm({ kind, companyId, service, onComplete, onSelected, onCancel, onCreated, onDirty, onBusy, readOnly = false }) {
  const captureRef = useRef(null);
  const {
    role, form, editingId, saving, partner, showForm, search, setSearch,
    recordSaved, plural, singular, documentRecord, setDocumentRecord, error,
    filteredRecords, loading, start, change, changePerson, changeDate, reset,
    edit, save, remove, displayName,
  } = useRdvUrbCompanyPeople({ kind, companyId, service, onCreated, onDirty, onBusy, readOnly });

  const columns = [
    {
      key: "name",
      header: "Nombre/Razón social",
      render: (record) => displayName(record.person),
    },
    {
      key: "rfc",
      header: "RFC",
      render: (record) => record.person.rfc || "—",
    },
    partner ? { key: "contribution_amount", header: "Aportación",
      render: record => record.contribution_amount == null ? "—" : "$"+record.contribution_amount }
      : { key: "position", header: "Cargo" },
    {
      key: "actions",
      header: "Acciones",
      render: (record) => readOnly ? <Link className="underline" to={`/datos/socios/${record.id}`}>Ver información</Link> : (
        <div className="flex flex-wrap gap-2">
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

  useRdvCaptureShortcuts({ scope: `people.${kind}`, busy: saving || readOnly, onNew: showForm ? undefined : start, onSave: showForm ? () => captureRef.current?.querySelector("form")?.requestSubmit() : undefined, onCancel: showForm && !onCreated ? reset : onCancel });

  return (
    <div ref={captureRef} className="space-y-4 p-2">
      {showForm && error && <p role="alert" className="text-danger">{error}</p>}
      {!showForm && <RdvDataTable compact
          columns={columns}
          data={filteredRecords}
          caption={partner ? "Socios registrados" : "Representantes legales registrados"}
          loading={loading}
          error={error}
          emptyTitle={search ? `No se encontraron ${plural}` : `No hay ${plural} registrados`}
          emptyDescription={readOnly ? undefined : search ? "Pruebe con otro nombre o RFC." : `Use Agregar ${singular} para capturar el primero.`}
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
              {!readOnly && <button type="button" disabled={saving} onClick={start}
                className="rounded bg-primary px-2 py-1 font-medium text-white">
                {`Agregar ${recordSaved ? "otro " : ""}${singular} · Alt+N`}
              </button>}
            </>
          )}
        />}

      {showForm && <RdvForm
        title={`${editingId ? "Editar" : "Agregar"} ${singular}`}
        description="Capture los datos personales y los detalles de la relación empresarial."
        onSubmit={save}
        onCancel={onCreated ? onCancel : reset}
        saving={saving}
        submitLabel={partner ? (editingId ? "Guardar socio" : "Agregar socio") : `${editingId ? "Guardar" : "Agregar"} representante`}
      >
        <div className="rdv-urb-grid" onChangeCapture={()=>onDirty?.(true)}>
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
              <div className="col-span-full">
                <RdvFormField id="representative-powers" label="Facultades otorgadas">
                  <RdvTextarea id="representative-powers" name="powers_description" value={form.powers_description} onChange={change} disabled={saving} rows={3} />
                </RdvFormField>
              </div>
            </>
          )}

          {Object.entries({start_date:"Fecha de inicio", end_date:"Fecha de término"}).map(([name,label])=>(
            <RdvUrbField key={name} id={kind+"-"+name} name={name} label={label} type="date"
              value={form[name]} disabled={saving} onChange={value=>changeDate(name,value)}/>
          ))}
          <div className="col-span-full">
            <RdvFormField id={`${kind}-notes`} label="Notas">
              <RdvTextarea id={`${kind}-notes`} name="notes" value={form.notes} onChange={change} disabled={saving} rows={3} />
            </RdvFormField>
          </div>
        </div>
      </RdvForm>}

      {documentRecord && (
        <section className="rounded-xl border border-slate-200 p-4" aria-label={`Documentos del ${singular}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Documentos de {displayName(documentRecord.person)}</h2>
            <button type="button" onClick={() => setDocumentRecord(null)} className="rounded-lg border px-3 py-1.5 text-sm">Cerrar documentos</button>
          </div>
          <RdvUrbCompanyDocuments key={documentRecord.id} companyId={companyId} representativeId={partner ? null : documentRecord.id} partnerId={partner ? documentRecord.id : null} />
        </section>
      )}

      {documentRecord && onSelected && <button type="button" disabled={saving} onClick={() => onSelected(documentRecord)} className="rounded-xl bg-slate-900 px-5 py-2 text-white">Regresar con este socio seleccionado</button>}
      {!readOnly && !showForm && onCancel && !onCreated && <button type="button" onClick={onCancel} disabled={saving} className="underline">{onSelected ? "Volver a la participación" : "Volver a la ficha"}</button>}
      {!readOnly && !showForm && onComplete && (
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
