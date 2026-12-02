/** Ficha y formulario común: bloques verticales, sin pestañas. */
import { useRef } from "react";
import { RdvUrbAddressForm } from "../../locations/index.js";
import RdvUrbPropertyField from "./RdvUrbPropertyField.jsx";
import RdvUrbPropertyAttachment from "./RdvUrbPropertyAttachment.jsx";
import RdvUrbPropertyPayments from "./RdvUrbPropertyPayments.jsx";
import useRdvUrbPropertyForm from "../hooks/useRdvUrbPropertyForm.js";
import useRdvUrbPropertyShortcuts from "../hooks/useRdvUrbPropertyShortcuts.js";
import { RDV_URB_PROPERTY_BLOCKS, RDV_URB_VEHICLE_BLOCKS } from "../config/RDV_URB_PROPERTY_BLOCKS.js";

export default function RdvUrbPropertyForm({ property, types = [], category = "property", readOnly = false, saving = false, error, onSave, onCancel, onNew, canWrite = false }) {
  const vehicle = category === "vehicle";
  const blocks = vehicle ? RDV_URB_VEHICLE_BLOCKS : RDV_URB_PROPERTY_BLOCKS;
  const { values, change, changeAsset, draft, changeDraft, dirty, save, hasDraft, discardDraft } = useRdvUrbPropertyForm(property, onSave);
  const formRef = useRef(null);
  const blocked = vehicle || hasDraft || saving || !canWrite || !types.length;
  function navigate(action) {
    if (!dirty || readOnly || window.confirm("Hay cambios sin guardar. ¿Desea salir y descartarlos?")) action();
  }
  function focusBlock(key) {
    const block = document.getElementById(`property-block-${key}`);
    block?.focus({ preventScroll: true });
    block?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  useRdvUrbPropertyShortcuts({
    sections: blocks, onSection: focusBlock, busy: saving,
    onNew: canWrite && onNew ? () => navigate(onNew) : undefined,
    onSave: !readOnly ? () => { if (!blocked) formRef.current?.requestSubmit(); } : undefined,
    onCancel: () => navigate(onCancel),
  });
  const field = (name, label, extra = {}) => <RdvUrbPropertyField name={name} label={label} value={values[name]} onChange={(value) => change(name, value)} readOnly={readOnly} disabled={saving} {...extra} />;
  const draftField = (name, label, extra = {}) => <RdvUrbPropertyField name={name} label={label} value={draft[name]} onChange={(value) => changeDraft(name, value)} readOnly={readOnly} disabled={saving} {...extra} />;
  const attachment = (name, label) => <RdvUrbPropertyAttachment name={name} label={label} value={draft[name]} onChange={(value) => changeDraft(name, value)} readOnly={readOnly} disabled={saving} />;
  const pending = !readOnly && <p className="mb-4 text-sm text-amber-700">Este bloque todavía no admite guardado. La captura es temporal.</p>;
  const containerProps = readOnly ? {} : { ref: formRef, onSubmit: (event) => { event.preventDefault(); if (!blocked) void save(); } };
  const Container = readOnly ? "div" : "form";
  return <Container {...containerProps} className="space-y-6">
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    {!readOnly && vehicle && <p role="status" className="rounded-xl bg-amber-50 p-4 text-amber-800">La captura de vehículos aún no admite guardado. Los datos introducidos son temporales.</p>}
    {!readOnly && !vehicle && !types.length && <p role="alert" className="text-amber-700">No hay tipos de inmueble disponibles para registrar o editar.</p>}
    {blocks.map((block, index) => <section id={`property-block-${block.key}`} key={block.key} tabIndex={-1} aria-labelledby={`property-heading-${block.key}`} className="scroll-mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 focus:outline-2 focus:outline-blue-500">
      <h2 id={`property-heading-${block.key}`} className="flex items-center justify-between text-lg font-semibold">{block.label}<kbd className="text-xs font-normal text-slate-500">Alt+{index + 1}</kbd></h2>
      {block.key === "identity" && (vehicle ? <div className="grid gap-5 md:grid-cols-2">
        {draftField("brand", "Marca", { maxLength: 100 })}
        {draftField("model", "Línea o modelo", { maxLength: 150 })}
        {draftField("year", "Año", { type: "number", min: "1886", step: "1" })}
        {draftField("vin", "NIV", { maxLength: 17, pattern: "[A-HJ-NPR-Za-hj-npr-z0-9]{17}" })}
        {attachment("invoice", "Factura")}
        {draftField("plates", "Placas", { maxLength: 20 })}
        {attachment("registration_card", "Tarjeta de circulación")}
      </div> : <>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <RdvUrbPropertyField name="name" label="Nombre del inmueble" value={values.asset.name} onChange={(value) => changeAsset("name", value)} readOnly={readOnly} disabled={saving} required maxLength={200} />
          {field("property_type", "Tipo de inmueble", { required: true, options: [{ value: "", label: "Seleccione un tipo" }, ...types.map((type) => ({ value: String(type.id), label: type.name }))] })}
          {field("land_area", "Superficie de terreno (m²)", { type: "number", min: "0", step: "0.01" })}
          {field("construction_area", "Superficie construida (m²)", { type: "number", min: "0", step: "0.01" })}
          {field("levels", "Niveles", { type: "number", min: "0", step: "1" })}
          <div>{draftField("cadastral_key", "Clave catastral")}{!readOnly && <p className="mt-2 text-xs text-amber-700">El guardado de la clave aún no está disponible.</p>}</div>
          {attachment("cadastral_file", "Adjunto de clave catastral")}
          <div><RdvUrbPropertyField name="rental_status" label="Estatus de renta" value="" readOnly={readOnly} disabled options={[{ value: "", label: "Catálogo pendiente de confirmar" }]} /><p className="mt-2 text-xs text-slate-500">{readOnly ? "Sin información de renta disponible." : "Opciones pendientes de confirmar con los requerimientos originales."}</p></div>
          <RdvUrbPropertyField name="description" label="Descripción" value={values.asset.description} onChange={(value) => changeAsset("description", value)} readOnly={readOnly} disabled={saving} />
          {[["bedrooms", "Recámaras", "1"], ["bathrooms", "Baños", "0.5"], ["parking_spaces", "Estacionamientos", "1"]].map(([key, label, step]) => <RdvUrbPropertyField key={key} name={key} label={label} type="number" min="0" step={step} value={values.physical_details[key] ?? ""} onChange={(value) => change("physical_details", { ...values.physical_details, [key]: value === "" ? "" : Number(value) })} readOnly={readOnly} disabled={saving} />)}
        </div>
        {readOnly ? <div className="grid gap-5 md:grid-cols-3">
          {[["postal_code", "Código postal"], ["state", "Estado"], ["municipality", "Municipio"], ["neighborhood", "Colonia"], ["street", "Calle"], ["exterior_number", "Número exterior"], ["interior_number", "Número interior"]].map(([name, label]) => <div key={name}>{field(name, label)}</div>)}
        </div> : <RdvUrbAddressForm value={values} onChange={(address) => { for (const key of ["postal_code", "state", "municipality", "neighborhood", "street", "exterior_number", "interior_number"]) if (address[key] !== values[key]) change(key, address[key]); }} disabled={saving} />}
      </>)}
      {block.key === "acquisition" && <>{pending}<div className="grid gap-5 md:grid-cols-3">
        {draftField("acquisition_date", "Fecha de adquisición", { type: "date" })}
        {draftField("seller", "Vendedor")}
        {draftField("initial_value", "Valor inicial", { type: "number", min: "0", step: "0.01" })}
      </div></>}
      {block.key === "deed" && <>{pending}<div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {draftField("deed_number", "Número de escritura")}
        {draftField("public_registry", "Inscripción en el Registro Público")}
        {draftField("notary_number", "Número de notaría")}
        {draftField("notary_name", "Nombre del notario")}
        {attachment("deed_file", "Escritura escaneada")}
      </div></>}
      {block.key === "payments" && <RdvUrbPropertyPayments payments={draft.payments} onChange={(value) => changeDraft("payments", value)} readOnly={readOnly} disabled={saving} />}
    </section>)}
    {hasDraft && !readOnly && !vehicle && <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
      Hay datos o archivos que todavía no se pueden guardar. No se ha enviado este borrador.
      <button type="button" disabled={saving} onClick={() => { if (window.confirm("¿Descartar la captura temporal de clave, adquisición, escritura, pagos y adjuntos?")) discardDraft(); }} className="ml-2 underline">Descartar campos pendientes para guardar el inmueble</button>
    </div>}
    <footer className="sticky bottom-0 flex justify-end gap-3 border-t bg-white p-4">
      <button type="button" disabled={saving} onClick={() => navigate(onCancel)} className="rounded-xl border px-4 py-2.5 text-sm">{readOnly ? "Volver al listado" : "Cancelar"} <kbd>Esc</kbd></button>
      {!readOnly && <button type="submit" disabled={blocked} aria-keyshortcuts="Control+Enter" className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm text-white disabled:opacity-50">{saving ? "Guardando…" : "Guardar"} <kbd>Ctrl+Enter</kbd></button>}
    </footer>
  </Container>;
}
