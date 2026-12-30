import { Ruler, CreditCard } from "lucide-react";
import RdvUrbFormActions from "../../../shared/components/workspace/RdvUrbFormActions.jsx";
import RdvUrbFormGrid from "../../../shared/components/workspace/RdvUrbFormGrid.jsx";
import RdvUrbFormSection from "../../../shared/components/workspace/RdvUrbFormSection.jsx";
import RdvUrbStatusBar from "../../../shared/components/workspace/RdvUrbStatusBar.jsx";
import useRdvUrbPendingChanges from "../../../shared/hooks/useRdvUrbPendingChanges.js";
import useRdvSectionNavigation from "../../../shared/hooks/useRdvSectionNavigation.js";
import { useRef } from "react";
import { RdvUrbAddressForm } from "../../locations/index.js";
import RdvUrbField from "../../../shared/components/workspace/RdvUrbField.jsx";
import RdvUrbPropertyAttachment from "./RdvUrbPropertyAttachment.jsx";
import RdvUrbPropertyPayments from "./RdvUrbPropertyPayments.jsx";
import useRdvUrbPropertyForm from "../hooks/useRdvUrbPropertyForm.js";
import useRdvUrbPropertyShortcuts from "../hooks/useRdvUrbPropertyShortcuts.js";
import { RDV_URB_PROPERTY_BLOCKS, RDV_URB_VEHICLE_BLOCKS } from "../config/RDV_URB_PROPERTY_BLOCKS.js";

export default function RdvUrbPropertyForm({ property, types = [], category = "property", readOnly = false, saving = false, error, onSave, onCancel, onNew, onDownload, downloading, canWrite = false, children }) {
  const vehicle = category === "vehicle";
  const blocks = vehicle ? RDV_URB_VEHICLE_BLOCKS : RDV_URB_PROPERTY_BLOCKS;
  const { values, change, changeAsset, draft, changeDraft, dirty, save } = useRdvUrbPropertyForm(property, onSave, category);
  const formRef = useRef(null);
  const blocked = saving || !canWrite || (!vehicle && !property?.id && !types.length);
  const { contentRef, goToSection } = useRdvSectionNavigation();
  const canLeave = useRdvUrbPendingChanges(dirty && !readOnly, saving);

  function submit(event) {
    event.preventDefault();
    if (blocked) return;
    const invalid = formRef.current.querySelector("input:invalid,select:invalid,textarea:invalid");
    if (invalid) {
      requestAnimationFrame(() => {
        invalid.scrollIntoView({ block: "center" });
        invalid.focus();
        invalid.reportValidity();
      });
      return;
    }
    void save();
  }

  useRdvUrbPropertyShortcuts({
    sections: blocks, onSection: goToSection, busy: saving,
    onNew: canWrite && onNew ? () => { if (canLeave()) onNew(); } : undefined,
    onSave: !readOnly ? () => formRef.current?.requestSubmit() : undefined,
    onCancel: () => { if (canLeave()) onCancel(); },
  });

  const field = (name, label, extra = {}) => <RdvUrbField name={name} label={label} value={values[name]} onChange={(value) => change(name, value)} readOnly={readOnly} disabled={saving} {...extra} />;
  const draftField = (name, label, extra = {}) => <RdvUrbField name={name} label={label} value={draft[name]} onChange={(value) => changeDraft(name, value)} readOnly={readOnly} disabled={saving} {...extra} />;
  const businessField = vehicle ? draftField : field;
  const attachment = (name, label) => <RdvUrbPropertyAttachment name={name} label={label} value={vehicle ? draft[name] : values[name]} onChange={(value) => vehicle ? changeDraft(name, value) : change(name, value)} readOnly={readOnly} disabled={saving} persistent={!vehicle} onDownload={onDownload} downloading={downloading} />;

  const Container = readOnly ? "div" : "form";
  const formProps = readOnly ? {} : { ref: formRef, noValidate: true, onSubmit: submit };
  return <Container {...formProps} className="flex min-h-0 flex-1 flex-col">
    {error && <p role="alert" className="bg-danger-soft px-3 py-1 text-danger">{error}</p>}
    {!readOnly && !vehicle && !property?.id && !types.length &&
      <p role="alert">No hay tipos de inmueble disponibles para registrar o editar.</p>}
    <div ref={contentRef} className="rdv-urb-compact min-h-0 flex-1 overflow-auto">
      {blocks.map(({ key, label, icon }, index) => {
        const heading = { title: label, icon, shortcut: `Alt+${index + 1}` };
        return <div key={key} data-section={key} tabIndex={-1} role="region" aria-label={label}>
          {key === "identity" && <>
            <RdvUrbFormSection {...heading}>
              <RdvUrbFormGrid className={vehicle ? "rdv-urb-vehicle-identity" : "rdv-urb-property-identity"}>
                {vehicle ? <>
                  {draftField("brand", "Marca", { maxLength: 100, required: true })}
                  {draftField("model", "Línea o modelo", { maxLength: 150, required: true })}
                  {draftField("year", "Año", { type: "number", min: "1886", max: "2200", step: "1" })}
                  {draftField("vin", "NIV", { maxLength: 17, pattern: "[A-HJ-NPR-Za-hj-npr-z0-9]{17}" })}
                  {draftField("plates", "Placas", { maxLength: 20 })}
                </> : <>
                  <RdvUrbField name="code" label="Identificador automático" value={property?.asset?.code || "Se asignará al guardar"} readOnly />
                  <RdvUrbField name="name" label="Nombre del inmueble" value={values.asset.name} onChange={(value) => changeAsset("name", value)} readOnly={readOnly} disabled={saving} required maxLength={200} />
                  {field("property_type", "Tipo de inmueble", { required: !property?.id, readOnly: readOnly || Boolean(property?.id), options: [{ value: "", label: "Seleccione un tipo" }, ...(property?.id && !types.some((type) => String(type.id) === String(values.property_type)) ? [{ value: values.property_type, label: property.property_type_name ?? `Tipo registrado (${values.property_type})` }] : []), ...types.map((type) => ({ value: String(type.id), label: type.name }))] })}
                </>}
              </RdvUrbFormGrid>
            </RdvUrbFormSection>
            {!vehicle && <RdvUrbFormSection title="Características físicas" icon={Ruler}>
              <RdvUrbFormGrid minWidth="12rem" className="rdv-urb-property-dimensions">
                  {field("land_area", "Superficie de terreno (m²)", { type: "number", min: "0", max: "999999999999.99", step: "0.01" })}
                  {field("construction_area", "Superficie construida (m²)", { type: "number", min: "0", max: "999999999999.99", step: "0.01" })}
                  {field("levels", "Niveles", { type: "number", min: "0", max: "32767", step: "1" })}
                  {field("cadastral_key", "Clave catastral", { maxLength: 100 })}
                  <div className="col-span-full">{field("physical_details", "Características físicas", { multiline: true, rows: 3 })}</div>
              </RdvUrbFormGrid>
            </RdvUrbFormSection>}
            {readOnly && children}
          </>}
          {key === "location" && <RdvUrbFormSection {...heading}>
            {readOnly ? <RdvUrbFormGrid>
              {[["postal_code", "Código postal"], ["state", "Estado"], ["municipality", "Municipio"], ["neighborhood", "Colonia"], ["street", "Calle"], ["exterior_number", "Número exterior"], ["interior_number", "Número interior"]].map(([name, label]) => <div key={name}>{field(name, label)}</div>)}
            </RdvUrbFormGrid> : <RdvUrbAddressForm value={values} onChange={(address) => { for (const key of ["postal_code", "state", "municipality", "neighborhood", "street", "exterior_number", "interior_number"]) if (address[key] !== values[key]) change(key, address[key]); }} disabled={saving} />}
          </RdvUrbFormSection>}
          {key === "acquisition" && <>
            <RdvUrbFormSection {...heading}>
              <RdvUrbFormGrid>
            {businessField("acquisition_date", "Fecha de adquisición", { type: "date" })}
            {businessField("seller", "Vendedor", { maxLength: 200 })}
            {businessField("initial_value", "Valor inicial", { type: "number", min: "0", step: "0.01" })}
              </RdvUrbFormGrid>
            </RdvUrbFormSection>
            <RdvUrbFormSection title="Pagos" icon={CreditCard}>
              <RdvUrbPropertyPayments payments={vehicle ? draft.payments : values.payments} onChange={(value) => vehicle ? changeDraft("payments", value) : change("payments", value)} readOnly={readOnly} disabled={saving} persistent onDownload={onDownload} downloading={downloading} />
            </RdvUrbFormSection>
          </>}
          {key === "deed" && <RdvUrbFormSection {...heading}>
            <RdvUrbFormGrid>
            {field("deed_number", "Número de escritura", { maxLength: 100 })}
            {field("public_registry", "Inscripción en el Registro Público", { maxLength: 250 })}
            {field("notary_number", "Número de notaría", { maxLength: 100 })}
            {field("notary_name", "Nombre del notario", { maxLength: 200 })}
            </RdvUrbFormGrid>
          </RdvUrbFormSection>}
          {key === "documents" && <RdvUrbFormSection {...heading}>
            <RdvUrbFormGrid>
              {vehicle ? <>
                {attachment("invoice", "Factura")}
                {attachment("registration_card", "Tarjeta de circulación")}
              </> : <>
                {attachment("cadastral_file", "Adjunto de clave catastral")}
                {attachment("deed_file", "Escritura escaneada")}
              </>}
            </RdvUrbFormGrid>
          </RdvUrbFormSection>}
        </div>;
      })}
    </div>
    <RdvUrbFormActions readOnly={readOnly} saving={saving} blocked={blocked}
      onCancel={() => { if (canLeave()) onCancel(); }}/>
    <RdvUrbStatusBar>{readOnly ? "Consulta" : dirty ? "Cambios sin guardar" : "Edición"}</RdvUrbStatusBar>
  </Container>;
}
