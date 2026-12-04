/** Ficha de información y captura de patrimonio en una sola pantalla. */
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useRdvUrbCompany } from "../../companies/index.js";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import RdvUrbPropertyForm from "../components/RdvUrbPropertyForm.jsx";
import useRdvUrbPropertyRecord from "../hooks/useRdvUrbPropertyRecord.js";

export default function RdvUrbPropertyFormPage({ category = "property", readOnly = false, children }) {
  const { activeCompany } = useRdvUrbCompany();
  const { id } = useParams();
  const { role } = useRdvUrbAuth();
  const base = `/propiedades/${category === "vehicle" ? "vehiculos" : "inmuebles"}`;
  if (!readOnly && !rdvUrbCanWrite(role)) return <Navigate to={base} replace />;
  return <RdvUrbPropertyRecordScreen key={`${activeCompany?.id}-${category}-${id ?? "new"}-${readOnly}`} companyId={activeCompany?.id} id={id} category={category} readOnly={readOnly} canWrite={rdvUrbCanWrite(role)} base={base}>{children}</RdvUrbPropertyRecordScreen>;
}

function RdvUrbPropertyRecordScreen({ companyId, id, category, readOnly, canWrite, base, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { record, types, loading, saving, error, loadError, save, retry, download, downloading } = useRdvUrbPropertyRecord(companyId, id, category);
  const label = category === "vehicle" ? "vehículo" : "inmueble";
  async function submit(payload) {
    if (!canWrite) return false;
    const saved = await save(payload);
    if (!saved) return false;
    navigate(`${base}/${saved.id}`, { replace: true, state: { saved: true } });
    return true;
  }
  if (loading) return <p role="status" className="p-6">Cargando información...</p>;
  if (loadError) return <section role="alert" className="space-y-4 rounded-2xl border bg-white p-6">
    <h1 className="text-xl font-semibold">No fue posible cargar la información del {label}</h1><p>{loadError}</p>
    <button type="button" onClick={retry} className="rounded-xl border px-4 py-2">Reintentar</button>
    <Link to={base} className="ml-4 underline">Volver al listado</Link>
  </section>;
  return <main className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div><p className="text-sm text-slate-500">Propiedades · {readOnly ? "Información" : id ? "Editar" : "Nuevo"}</p>
        <h1 className="mt-2 text-2xl font-bold">{readOnly ? record?.asset?.name || `Información del ${label}` : `${id ? "Editar" : "Nuevo"} ${label}`}</h1>
        {record?.asset?.code && <p className="mt-2 text-sm text-slate-500">{record.asset.code}</p>}
      </div>
      {readOnly && canWrite && <Link to={`${base}/${id}/editar`} className="rounded-xl bg-slate-900 px-5 py-3 text-sm text-white">Editar información</Link>}
    </header>
    {location.state?.saved && readOnly && <p role="status" className="rounded-xl bg-green-50 p-4 text-green-700">El inmueble se guardó correctamente.</p>}
    <RdvUrbPropertyForm property={record} types={types} category={category} readOnly={readOnly} saving={saving} error={error} canWrite={canWrite} onDownload={download} downloading={downloading} onSave={submit} onCancel={() => navigate(base)} onNew={() => navigate(`${base}/nuevo`)} />
    {readOnly && children}
  </main>;
}
