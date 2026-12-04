/** Ficha y formulario común: bloques verticales, sin pestañas. */
import { useRef } from "react";
import { RdvUrbAddressForm } from "../../locations/index.js";
import RdvUrbPropertyField from "./RdvUrbPropertyField.jsx";
import RdvUrbPropertyAttachment from "./RdvUrbPropertyAttachment.jsx";
import RdvUrbPropertyPayments from "./RdvUrbPropertyPayments.jsx";
import useRdvUrbPropertyForm from "../hooks/useRdvUrbPropertyForm.js";
import useRdvUrbPropertyShortcuts from "../hooks/useRdvUrbPropertyShortcuts.js";
import { RDV_URB_PROPERTY_BLOCKS, RDV_URB_VEHICLE_BLOCKS } from "../config/RDV_URB_PROPERTY_BLOCKS.js";

export default function RdvUrbPropertyForm({ property, types = [], category = "property", readOnly = false, saving = false, error, onSave, onCancel, onNew, onDownload, downloading, canWrite = false }) {
  const vehicle = category === "vehicle";
  const blocks = vehicle ? RDV_URB_VEHICLE_BLOCKS : RDV_URB_PROPERTY_BLOCKS;
  const { values, change, changeAsset, draft, changeDraft, dirty, save } = useRdvUrbPropertyForm(property, onSave);
  const formRef = useRef(null);
  const blocked = vehicle || saving || !canWrite || (!property?.id && !types.length);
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
  const businessField = vehicle ? draftField : field;
  const attachment = (name, label) => <RdvUrbPropertyAttachment name={name} label={label} value={vehicle ? draft[name] : values[name]} onChange={(value) => vehicle ? changeDraft(name, value) : change(name, value)} readOnly={readOnly} disabled={saving} persistent={!vehicle} onDownload={onDownload} downloading={downloading} />;
  const pending = vehicle && !readOnly && <p className="mb-4 text-sm text-amber-700">Este bloque todavía no admite guardado. La captura es temporal.</p>;
  const containerProps = readOnly ? {} : { ref: formRef, onSubmit: (event) => { event.preventDefault(); if (!blocked) void save(); } };
  const Container = readOnly ? "div" : "form";
  return <Container {...containerProps} className={vehicle ? "space-y-6" : "space-y-4"}>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    {!readOnly && vehicle && <p role="status" className="rounded-xl bg-amber-50 p-4 text-amber-800">La captura de vehículos aún no admite guardado. Los datos introducidos son temporales.</p>}
    {!readOnly && !vehicle && !property?.id && !types.length && <p role="alert" className="text-amber-700">No hay tipos de inmueble disponibles para registrar o editar.</p>}
    {blocks.map((block, index) => <section id={`property-block-${block.key}`} key={block.key} tabIndex={-1} aria-labelledby={`property-heading-${block.key}`} className={`scroll-mt-6 rounded-2xl border border-slate-200 bg-white focus:outline-2 focus:outline-blue-500 ${vehicle ? "space-y-5 p-6" : "space-y-4 p-4"}`}>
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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <RdvUrbPropertyField name="code" label="Identificador automático" value={property?.asset?.code || "Se asignará al guardar"} readOnly />
          <RdvUrbPropertyField name="name" label="Nombre del inmueble" value={values.asset.name} onChange={(value) => changeAsset("name", value)} readOnly={readOnly} disabled={saving} required maxLength={200} />
          {field("property_type", "Tipo de inmueble", { required: !property?.id, readOnly: readOnly || Boolean(property?.id), options: [{ value: "", label: "Seleccione un tipo" }, ...(property?.id && !types.some((type) => String(type.id) === String(values.property_type)) ? [{ value: values.property_type, label: `Tipo registrado (${values.property_type})` }] : []), ...types.map((type) => ({ value: String(type.id), label: type.name }))] })}
          {field("land_area", "Superficie de terreno (m²)", { type: "number", min: "0", step: "0.01" })}
          {field("construction_area", "Superficie construida (m²)", { type: "number", min: "0", step: "0.01" })}
          {field("levels", "Niveles", { type: "number", min: "0", step: "1" })}
          {field("cadastral_key", "Clave catastral", { maxLength: 100 })}
          {attachment("cadastral_file", "Adjunto de clave catastral")}
          <div><RdvUrbPropertyField name="rental_status" label="Estatus de renta" value="" readOnly={readOnly} disabled options={[{ value: "", label: "Catálogo pendiente de confirmar" }]} /><p className="mt-2 text-xs text-slate-500">{readOnly ? "Sin información de renta disponible." : "Opciones pendientes de confirmar con los requerimientos originales."}</p></div>
          <RdvUrbPropertyField name="description" label="Descripción" value={values.asset.description} onChange={(value) => changeAsset("description", value)} readOnly={readOnly} disabled={saving} />
          <div className="md:col-span-2 xl:col-span-3">{field("physical_details", "Características físicas", { multiline: true, rows: 3 })}</div>
        </div>
        {readOnly ? <div className="grid gap-5 md:grid-cols-3">
          {[["postal_code", "Código postal"], ["state", "Estado"], ["municipality", "Municipio"], ["neighborhood", "Colonia"], ["street", "Calle"], ["exterior_number", "Número exterior"], ["interior_number", "Número interior"]].map(([name, label]) => <div key={name}>{field(name, label)}</div>)}
        </div> : <RdvUrbAddressForm value={values} onChange={(address) => { for (const key of ["postal_code", "state", "municipality", "neighborhood", "street", "exterior_number", "interior_number"]) if (address[key] !== values[key]) change(key, address[key]); }} disabled={saving} />}
      </>)}
      {block.key === "acquisition" && <>{pending}<div className="grid gap-5 md:grid-cols-3">
        {businessField("acquisition_date", "Fecha de adquisición", { type: "date" })}
        {businessField("seller", "Vendedor", { maxLength: vehicle ? undefined : 200 })}
        {businessField("initial_value", "Valor inicial", { type: "number", min: "0", step: "0.01" })}
      </div></>}
      {block.key === "deed" && <>{pending}<div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {field("deed_number", "Número de escritura", { maxLength: 100 })}
        {field("public_registry", "Inscripción en el Registro Público", { maxLength: 250 })}
        {field("notary_number", "Número de notaría", { maxLength: 100 })}
        {field("notary_name", "Nombre del notario", { maxLength: 200 })}
        {attachment("deed_file", "Escritura escaneada")}
      </div></>}
      {block.key === "payments" && <RdvUrbPropertyPayments payments={vehicle ? draft.payments : values.payments} onChange={(value) => vehicle ? changeDraft("payments", value) : change("payments", value)} readOnly={readOnly} disabled={saving} persistent={!vehicle} onDownload={onDownload} downloading={downloading} />}
    </section>)}
    <footer className="sticky bottom-0 flex justify-end gap-3 border-t bg-white p-4">
      <button type="button" disabled={saving} onClick={() => navigate(onCancel)} className="rounded-xl border px-4 py-2.5 text-sm">{readOnly ? "Volver al listado" : "Cancelar"} <kbd>Esc</kbd></button>
      {!readOnly && <button type="submit" disabled={blocked} aria-keyshortcuts="Control+Enter" className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm text-white disabled:opacity-50">{saving ? "Guardando…" : "Guardar"} <kbd>Ctrl+Enter</kbd></button>}
    </footer>
  </Container>;
}
