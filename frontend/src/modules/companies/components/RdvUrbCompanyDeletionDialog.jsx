import { useState } from "react";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvUrbConfirmDialog from "../../../shared/components/workspace/RdvUrbConfirmDialog.jsx";
import useRdvUrbCompanyDeletionPreview from "../hooks/useRdvUrbCompanyDeletionPreview.js";

export default function RdvUrbCompanyDeletionDialog({ company, busy, error, onCancel, onConfirm }) {
  const { preview, error: loadError } = useRdvUrbCompanyDeletionPreview(company.id);
  const [name, setName] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const ready = preview?.token && name === company.name && confirmation === "ELIMINAR";
  return <RdvUrbConfirmDialog
    message={<strong className="text-danger">Eliminar empresa definitivamente</strong>}
    confirmLabel="Eliminar definitivamente" busy={busy} blocked={!ready || Boolean(error)}
    onCancel={onCancel} onConfirm={() => onConfirm({ name, confirmation, token: preview.token })}>
    <div className="mt-3 space-y-3 text-sm">
      <p>Se eliminarán la empresa y sus datos exclusivos, incluidos los archivos. Esta acción no se puede deshacer.</p>
      {!preview && !loadError && <p role="status">Revisando registros relacionados…</p>}
      {preview && <>
        <dl className="divide-y divide-border rounded-lg bg-background px-3">
          {Object.entries(preview.counts).map(([label, count]) =>
            <div key={label} className="flex justify-between gap-3 py-1"><dt>{label}</dt><dd className="font-semibold">{count}</dd></div>)}
          {!Object.keys(preview.counts).length && <div className="py-2"><dt>Registros relacionados</dt><dd>Sin registros</dd></div>}
        </dl>
        <p>Se conservarán los usuarios, los roles y los datos compartidos con otras empresas.</p>
        <p>Escriba el nombre completo de la empresa y después la palabra ELIMINAR.</p>
        <strong className="block break-words whitespace-pre-wrap">{company.name}</strong>
        <RdvInput id="company-delete-name" label="Nombre de la empresa" value={name}
          onChange={event => setName(event.target.value)} disabled={busy} autoComplete="off"/>
        <RdvInput id="company-delete-confirm" label="Escriba ELIMINAR" value={confirmation}
          onChange={event => setConfirmation(event.target.value)} disabled={busy} autoComplete="off"/>
      </>}
      {(error || loadError) && <p role="alert" className="text-danger">{error || loadError} Cierre y vuelva a abrir para actualizar el resumen.</p>}
    </div>
  </RdvUrbConfirmDialog>;
}
