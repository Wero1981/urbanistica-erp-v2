import { UserRound, Scale } from "lucide-react";
import RdvSectionHeading from "../../../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvUrbField from "../../../../../shared/components/workspace/RdvUrbField.jsx";
import useRdvCaptureShortcuts from "../../../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import RdvFormField from "../../../../../shared/components/ui/RdvFormField.jsx";
import RdvMaskedInput from "../../../../../shared/components/ui/RdvMaskedInput.jsx";
import RdvSelect from "../../../../../shared/components/ui/RdvSelect.jsx";
import RdvTextarea from "../../../../../shared/components/ui/RdvTextarea.jsx";
import { useRef } from "react";
import RdvUrbDrawer from "../../../../../shared/components/workspace/RdvUrbDrawer.jsx";
import RdvUrbButton from "../../../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbFormActions from "../../../../../shared/components/workspace/RdvUrbFormActions.jsx";
import RdvUrbCompanyDocumentFields from "../RdvUrbCompanyDocumentFields.jsx";
import useRdvUrbCompanyPerson from "../../../hooks/useRdvUrbCompanyPerson.js";

export default function RdvUrbCompanyPeopleForm({ companyId, kind, record, onCancel, onAccept, onCreated, readOnly }) {
  const ref = useRef(null);
  const partner = kind === "partner";
  const singular = partner ? "socio" : "representante legal";
  const assigning = Boolean(record?.sourcePartner);
  const title = (readOnly ? "Documentación del" : assigning ? "Asignar" : record ? "Editar" : "Registrar") + " " + singular;
  const { form, saving, error, documents, partnerId, representativeId, change, changePerson, changeDate, save } =
    useRdvUrbCompanyPerson({ companyId, kind, record, onAccept, onCreated, readOnly });
  const busy = saving || documents.busy;
  const blocked = busy || documents.loading || Boolean(documents.error);
  function cancel() {
    if (!busy) onCancel();
  }
  useRdvCaptureShortcuts({
    scope: "companies.person", onCancel: cancel,
    onSave: () => { if (!readOnly && !blocked) ref.current?.requestSubmit(); },
  });

  return <RdvUrbDrawer label={title} onCancel={cancel}>
    <form ref={ref} onSubmit={save} className="flex h-full min-h-0 flex-col gap-2">
      <RdvSectionHeading icon={partner ? UserRound : Scale}>{title}</RdvSectionHeading>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-1">
        {!readOnly && !onCreated && <p className="text-xs text-text-muted">
          {record && !record.draft ? "Los datos personales y adjuntos se guardan ahora. Los cambios de asignación se aplican al guardar la ficha." :
            "El alta y sus archivos quedarán pendientes hasta guardar la ficha de la empresa."}
        </p>}
        {!readOnly && <div className="rdv-urb-grid">
          {assigning ? <div className="col-span-full rounded border border-border p-2">
            <strong>{form.person.person_type === "moral" ? form.person.business_name :
              [form.person.first_name, form.person.last_name].join(" ")}</strong>
            <p>Socio · RFC {form.person.rfc || "sin registrar"}</p>
          </div> : <>
          <RdvFormField id={`${kind}-person-type`} label="Tipo de persona" required>
            <RdvSelect id={`${kind}-person-type`} name="person_type" value={form.person.person_type} onChange={changePerson} disabled={saving} required options={[
              { value: "fisica", label: "Persona física" },
              { value: "moral", label: "Persona moral" },
            ]} />
          </RdvFormField>
          {form.person.person_type === "fisica" ? (
            <>
              <RdvFormField id={`${kind}-first-name`} label="Nombre(s)" required>
                <RdvMaskedInput id={`${kind}-first-name`} name="first_name" maxLength={100} value={form.person.first_name} onChange={changePerson} disabled={saving} required />
              </RdvFormField>
              <RdvFormField id={`${kind}-last-name`} label="Apellidos" required>
                <RdvMaskedInput id={`${kind}-last-name`} name="last_name" maxLength={150} value={form.person.last_name} onChange={changePerson} disabled={saving} required />
              </RdvFormField>
              <RdvFormField id={`${kind}-curp`} label="CURP">
                <RdvMaskedInput id={`${kind}-curp`} name="curp" value={form.person.curp} onChange={changePerson} disabled={saving} maxLength={18} />
              </RdvFormField>
            </>
          ) : (
            <RdvFormField id={`${kind}-business-name`} label="Razón social" required>
              <RdvMaskedInput id={`${kind}-business-name`} name="business_name" maxLength={200} value={form.person.business_name} onChange={changePerson} disabled={saving} required />
            </RdvFormField>
          )}
          <RdvFormField id={`${kind}-rfc`} label="RFC">
            <RdvMaskedInput id={`${kind}-rfc`} name="rfc" personType={form.person.person_type} value={form.person.rfc} onChange={changePerson} disabled={saving} maxLength={13} />
          </RdvFormField>
          <RdvFormField id={`${kind}-nationality`} label="Nacionalidad">
            <RdvMaskedInput id={`${kind}-nationality`} name="nationality" maxLength={100} value={form.person.nationality} onChange={changePerson} disabled={saving} />
          </RdvFormField>
          <RdvFormField id={`${kind}-email`} label="Correo electrónico">
            <RdvMaskedInput id={`${kind}-email`} name="email" type="email" value={form.person.email} onChange={changePerson} disabled={saving} />
          </RdvFormField>
          <RdvFormField id={`${kind}-phone`} label="Teléfono">
            <RdvMaskedInput id={`${kind}-phone`} name="phone" value={form.person.phone} onChange={changePerson} disabled={saving} />
          </RdvFormField>

          </>}
          {partner ? (
            <>
              <RdvFormField id="partner-contribution" label="Aportación de capital">
                <RdvMaskedInput id="partner-contribution" name="contribution_amount" type="number" min="0" step="0.01" value={form.contribution_amount} onChange={change} disabled={saving} />
              </RdvFormField>
            </>
          ) : (
            <>
              <RdvFormField id="representative-position" label="Cargo" required>
                <RdvMaskedInput id="representative-position" name="position" maxLength={150} value={form.position} onChange={change} disabled={saving} required />
              </RdvFormField>
              <RdvFormField id="representative-deed" label="Escritura del poder">
                <RdvMaskedInput id="representative-deed" name="power_deed_number" maxLength={100} value={form.power_deed_number} onChange={change} disabled={saving} />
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
        </div>}
        <RdvUrbCompanyDocumentFields controller={documents} representativeId={representativeId}
          partnerId={partnerId} disabled={saving}/>
      </div>
      {readOnly ? <RdvUrbButton onClick={cancel} disabled={busy}>Cerrar · Esc</RdvUrbButton> :
        <RdvUrbFormActions onCancel={cancel} saving={busy} blocked={blocked}/>}
    </form>
  </RdvUrbDrawer>;
}
