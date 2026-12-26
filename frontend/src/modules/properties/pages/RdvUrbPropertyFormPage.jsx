import RdvUrbWorkspace from "../../../shared/components/workspace/RdvUrbWorkspace.jsx";
import RdvUrbPageHeader from "../../../shared/components/workspace/RdvUrbPageHeader.jsx";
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
  const { user } = useRdvUrbAuth();
  const base = `/propiedades/${category === "vehicle" ? "vehiculos" : "inmuebles"}`;
  if (!readOnly && !rdvUrbCanWrite(user.role, "propiedades")) return <Navigate to={base} replace />;
  return <RdvUrbPropertyRecordScreen key={`${activeCompany?.id}-${category}-${id ?? "new"}-${readOnly}`} companyId={activeCompany?.id} id={id} category={category} readOnly={readOnly} canWrite={rdvUrbCanWrite(user.role, "propiedades")} base={base}>{children}</RdvUrbPropertyRecordScreen>;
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
  return <RdvUrbWorkspace contrast>
    <RdvUrbPageHeader
      title={readOnly ? record?.asset?.name || `Información del ${label}` : `${id ? "Editar" : "Nuevo"} ${label}`}
      description={record?.asset?.code}
      actions={readOnly && canWrite && <Link to={`${base}/${id}/editar`} className="rounded border border-border px-2 py-1">Editar información</Link>}/>
    {location.state?.saved && readOnly && <p role="status" className="px-3 text-success">El {label} se guardó correctamente.</p>}
    <RdvUrbPropertyForm property={record} types={types} category={category} readOnly={readOnly} saving={saving} error={error} canWrite={canWrite} onDownload={download} downloading={downloading} onSave={submit} onCancel={() => navigate(base)} onNew={() => navigate(`${base}/nuevo`)}>
      {children}
    </RdvUrbPropertyForm>
  </RdvUrbWorkspace>;
}
