import { Building2, Files } from "lucide-react";
import RdvSectionHeading from "../../../../../shared/components/ui/RdvSectionHeading.jsx";
/** Edición compacta con un único guardado de datos, domicilio y adjuntos. */
import { useEffect, useRef, useState } from "react";
import useRdvCaptureShortcuts from "../../../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import RdvUrbFormSection from "../../../../../shared/components/workspace/RdvUrbFormSection.jsx";
import RdvUrbFormActions from "../../../../../shared/components/workspace/RdvUrbFormActions.jsx";
import useRdvUrbCompanyGeneralEditor from "../../../hooks/useRdvUrbCompanyGeneralEditor.js";
import RdvUrbCompanyAddressFields from "./RdvUrbCompanyAddressFields.jsx";
import RdvUrbCompanyDocumentFields from "../RdvUrbCompanyDocumentFields.jsx";
import RdvFormField from "../../../../../shared/components/ui/RdvFormField.jsx";
import RdvMaskedInput from "../../../../../shared/components/ui/RdvMaskedInput.jsx";
import RdvSelect from "../../../../../shared/components/ui/RdvSelect.jsx";
import RdvTextarea from "../../../../../shared/components/ui/RdvTextarea.jsx";

export default function RdvUrbCompanyGeneralForm({ company, onSaved, onCancel, onDirty, onBusy, active, contentRef, blocked, dirty, committing, children }) {
  const editor = useRdvUrbCompanyGeneralEditor(company);
  const { form, change, address, setAddress, loading, loadError, retry, saving, error, success, errors, documents, save } = editor;
  const [original, setOriginal] = useState(null);
  const fieldsChanged = original && [form, address].some((values, index) =>
    Object.keys(values).some(key => values[key] !== original[index][key]));
  const hasChanges = Boolean(fieldsChanged || documents.pending.length || documents.removals.length);
  const formRef = useRef(null);
  const disabled = committing || saving || loading || Boolean(loadError) || documents.loading || !documents.canWrite;

  useEffect(() => { onBusy?.(saving || documents.busy); }, [saving, documents.busy, onBusy]);
  useEffect(() => {
    if (hasChanges !== Boolean(dirty)) onDirty(hasChanges);
  }, [hasChanges, dirty, onDirty]);

  const skipCompany = !dirty;
  const saveDisabled = committing || blocked || (!skipCompany && (disabled || Boolean(documents.error)));

  useRdvCaptureShortcuts({
    scope: "companies.data.general",
    busy: committing || !active || saving || documents.busy,
    onSave: saveDisabled ? undefined : () => formRef.current?.requestSubmit(),
    onCancel,
  });

  async function submit(event) {
    event.preventDefault();
    if (!active || saveDisabled) return;
    if (!skipCompany) {
      if (!await save()) {
        requestAnimationFrame(() => {
          const field = formRef.current?.querySelector('[aria-invalid="true"], [role="alert"]');
          field?.scrollIntoView({ block: "center" });
          field?.focus();
        });
        return;
      }
      setOriginal(null);
    }
    await onSaved();
  }

  return <>
    <div ref={contentRef} className="rdv-urb-compact min-h-0 flex-1 overflow-auto">
      <form id="company-general" data-section="general" tabIndex={-1} noValidate={skipCompany}
        onChangeCapture={event => {
          if (!original && event.target.type !== "file") setOriginal([form, address]);
        }} ref={formRef} onSubmit={submit} className="space-y-2" aria-label="Datos generales">
      {loading && <p role="status">Cargando domicilio...</p>}
      {loadError && <p role="alert" className="text-red-700">{loadError} <button type="button" onClick={retry} className="underline">Reintentar</button></p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{success}</p>}
      {errors.address && <p tabIndex={-1} role="alert" className="text-sm text-red-700">{errors.address}</p>}
      <div className="space-y-2">
        <fieldset disabled={disabled} className="min-w-0 border-b border-border p-2">
          <RdvSectionHeading as="legend" icon={Building2} shortcut="Alt+1">Información general y fiscal</RdvSectionHeading>
          <div className="rdv-urb-grid rdv-urb-company-identity">
          <RdvFormField id="company-rfc" label="RFC" error={errors.rfc}>
            <RdvMaskedInput id="company-rfc" name="rfc" aria-invalid={Boolean(errors.rfc)} aria-describedby={errors.rfc ? "company-rfc-error" : undefined} personType={form.company_type} value={form.rfc} onChange={change} maxLength={13} disabled={disabled} />
          </RdvFormField>
          <RdvFormField id="company-tax-regime" label="Régimen fiscal" required>
            <RdvSelect id="company-tax-regime" name="tax_regime" value={form.tax_regime} onChange={change} required disabled={disabled} options={[
              { value: "", label: "Seleccione un régimen fiscal" },
              { value: "601", label: "601 - General de Ley Personas Morales" },
              { value: "626", label: "626 - Régimen Simplificado de Confianza" },
              { value: "612", label: "612 - Personas Físicas con Actividades Empresariales" },
              { value: "606", label: "606 - Arrendamiento" },
              { value: "otro", label: "Otro" },
            ]} />
          </RdvFormField>
          <RdvFormField
            id="company-type"
            label="Tipo de contribuyente"
            required
          >
            <RdvSelect
              id="company-type"
              name="company_type"
              value={form.company_type}
              onChange={change}
              disabled={disabled}
              required
              options={[
                { value: "moral", label: "Persona moral" },
                { value: "fisica", label: "Persona física" },
              ]}
            />
          </RdvFormField>

          <RdvFormField
            id="company-name"
            label="Razón social o nombre completo"
            required
            error={errors.name}
          >
            <RdvMaskedInput
              id="company-name"
              name="name"
              value={form.name}
              onChange={change}
              disabled={disabled}
              maxLength={200}
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={
                errors.name ? "company-name-error" : undefined
              }
            />
          </RdvFormField>

          <RdvFormField
            id="company-trade-name"
            label="Nombre comercial"
          >
            <RdvMaskedInput
              id="company-trade-name"
              name="trade_name"
              value={form.trade_name}
              onChange={change}
              disabled={disabled}
              maxLength={200}
            />
          </RdvFormField>

          <RdvFormField
            id="company-economic-activity"
            label="Actividad económica"
          >
            <RdvTextarea
              id="company-economic-activity"
              name="economic_activity"
              value={form.economic_activity}
              onChange={change}
              disabled={disabled}
              rows={1}
            />
          </RdvFormField>
          </div>
        </fieldset>
        <RdvUrbCompanyAddressFields value={address} onChange={setAddress} disabled={disabled} />
      </div>
      </form>
      {children}
      <RdvUrbFormSection title="Documentación" icon={Files}>
        <RdvUrbCompanyDocumentFields controller={documents} compact disabled={disabled}/>
      </RdvUrbFormSection>
    </div>
    {active && <RdvUrbFormActions formId="company-general" onCancel={onCancel}
      saving={committing || saving || documents.busy} blocked={saveDisabled}/>}
  </>;
}
