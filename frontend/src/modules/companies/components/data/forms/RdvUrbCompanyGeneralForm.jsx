/** Edición compacta con un único guardado de datos, domicilio y adjuntos. */
import { useContext, useEffect, useRef } from "react";
import { RdvUrbShortcutContext } from "../../../../../core/navigation/contexts/RdvUrbShortcutContext.js";
import { RDV_URB_SHORTCUT_KEYS } from "../../../../../core/navigation/constants/RDV_URB_SHORTCUT_KEYS.js";
import { RDV_URB_SHORTCUT_PRIORITIES } from "../../../../../core/navigation/constants/RDV_URB_SHORTCUT_PRIORITIES.js";
import useRdvUrbCompanyGeneralEditor from "../../../hooks/useRdvUrbCompanyGeneralEditor.js";
import RdvUrbCompanyAddressFields from "./RdvUrbCompanyAddressFields.jsx";
import RdvUrbCompanyDocumentFields from "../RdvUrbCompanyDocumentFields.jsx";
import RdvFormField from "../../../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../../../shared/components/ui/RdvSelect.jsx";
import RdvTextarea from "../../../../../shared/components/ui/RdvTextarea.jsx";

export default function RdvUrbCompanyGeneralForm({ company, onSaved, onCancel, onDirty, onBusy, active = true }) {
  const editor = useRdvUrbCompanyGeneralEditor(company, onSaved);
  const { form, change, address, setAddress, loading, loadError, retry, saving, error, success, errors, documents, save } = editor;
  const formRef = useRef(null);
  const { registerShortcut } = useContext(RdvUrbShortcutContext);
  const disabled = saving || loading || Boolean(loadError) || documents.loading || !documents.canWrite;

  useEffect(() => { onBusy?.(saving || documents.busy); }, [saving, documents.busy, onBusy]);
  useEffect(() => {
    if (documents.pending.length || documents.removals.length) onDirty?.(true);
  }, [documents.pending, documents.removals, onDirty]);

  const saveDisabled = disabled || Boolean(documents.error);

  useEffect(() => registerShortcut({
    id: "companies.data.general.save",
    keys: RDV_URB_SHORTCUT_KEYS.SAVE,
    description: "Guardar todos los datos generales",
    priority: RDV_URB_SHORTCUT_PRIORITIES.FORM,
    allowInEditable: true,
    enabled: active,
    handler: () => { if (!saveDisabled) formRef.current?.requestSubmit(); },
  }), [registerShortcut, saveDisabled, active]);

  function submit(event) {
    event.preventDefault();
    if (!saveDisabled) void save().then(ok => { if (ok) onDirty?.(false); });
  }

  return <form onChangeCapture={()=>onDirty?.(true)} ref={formRef} onSubmit={submit} className="space-y-4 p-2" aria-label="Datos generales">
    {loading && <p role="status">Cargando domicilio...</p>}
    {loadError && <p role="alert" className="text-red-700">{loadError} <button type="button" onClick={retry} className="underline">Reintentar</button></p>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {success && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{success}</p>}
    {errors.address && <p role="alert" className="text-sm text-red-700">{errors.address}</p>}
    <div className="rdv-urb-grid [--field-width:30rem]">
      <fieldset disabled={disabled} className="min-w-0 rounded-xl border border-slate-200 p-4">
        <legend className="px-1 font-semibold">Información general y fiscal</legend>
        <div className="rdv-urb-grid [--field-width:12rem]">
        <RdvFormField id="company-rfc" label="RFC" required error={errors.rfc}>
          <RdvInput id="company-rfc" name="rfc" value={form.rfc} onChange={change} maxLength={13} required disabled={disabled} />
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
          <RdvInput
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
          <RdvInput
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
    <RdvUrbCompanyDocumentFields controller={documents} compact disabled={disabled} />
    <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white py-3">
      <p className="text-xs text-slate-500">Los cambios y archivos se guardan juntos al pulsar Guardar.</p>
      <div className="flex gap-3">
        <button type="button" onClick={onCancel} disabled={saving} className="rounded-xl border px-4 py-2.5 text-sm">Cancelar</button>
        <button type="submit" disabled={saveDisabled} aria-keyshortcuts="Control+Enter" className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">
          {saving ? "Guardando…" : "Guardar"} <kbd className="ml-2 text-xs opacity-75">Ctrl+Enter</kbd>
        </button>
      </div>
    </footer>
  </form>;
}
