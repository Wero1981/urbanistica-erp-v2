import { UserRound, Files } from "lucide-react";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useRdvUrbCompany } from "../hooks/useRdvUrbCompany.js";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { rdvUrbCompanyPartnerService } from "../services/rdvUrbCompanyDataService.js";
import RdvUrbCompanyDocuments from "../components/data/RdvUrbCompanyDocuments.jsx";
import useRdvCaptureShortcuts from "../../../core/navigation/hooks/useRdvCaptureShortcuts.js";

export default function RdvUrbPartnerPage({ children }) {
  const { activeCompany } = useRdvUrbCompany();
  const { id } = useParams();
  return <RdvUrbPartnerRecord key={`${activeCompany.id}-${id}`} companyId={activeCompany.id} id={id}>{children}</RdvUrbPartnerRecord>;
}

function RdvUrbPartnerRecord({ companyId, id, children }) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { user } = useRdvUrbAuth();
  useEffect(() => {
    let active = true;
    rdvUrbCompanyPartnerService.get(companyId, id).then((data) => { if (active) setRecord(data); }).catch((err) => { if (active) setError(rdvUrbApiError(err)); });
    return () => { active = false; };
  }, [companyId, id, attempt]);
  useRdvCaptureShortcuts({ scope: "partner.info", onCancel: () => window.history.back(), sections: [{ key: "info", label: "Información" }, { key: "documents", label: "Documentos" }, { key: "businesses", label: "Negocios" }], onSection: (key) => { const node = document.getElementById(`partner-${key}`); node?.focus(); node?.scrollIntoView({ behavior: "smooth" }); } });
  if (error) return <p role="alert">{error} <button type="button" className="underline" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Reintentar</button></p>;
  if (!record) return <p role="status">Cargando socio…</p>;
  const person = record.person;
  const fields = [["Tipo de persona", person.person_type === "moral" ? "Persona moral" : "Persona física"], ["RFC", person.rfc], ["CURP", person.curp], ["Correo", person.email], ["Teléfono", person.phone], ["Nacionalidad", person.nationality], ["Notas personales", person.notes], ["Aportación", record.contribution_amount], ["Ingreso", record.start_date], ["Salida", record.end_date], ["Notas", record.notes]];
  return <main className="space-y-5"><header><p className="text-sm text-slate-500">Datos · Socios · Información</p><h1 className="text-2xl font-bold">{person.business_name || `${person.first_name} ${person.last_name}`}</h1><Link to="/datos" className="underline">Volver a Datos</Link></header><section id="partner-info" tabIndex={-1} className="rounded-2xl border bg-white p-5"><RdvSectionHeading className="mb-4" icon={UserRound} shortcut="Alt+1">Información</RdvSectionHeading><dl className="grid gap-4 md:grid-cols-3">{fields.map(([label, value]) => <div key={label}><dt className="text-sm text-slate-500">{label}</dt><dd className="break-words">{value ?? "—"}</dd></div>)}</dl></section><section id="partner-documents" tabIndex={-1}><RdvSectionHeading icon={Files} shortcut="Alt+2">Documentos</RdvSectionHeading><RdvUrbCompanyDocuments companyId={companyId} partnerId={record.id} readOnly={!rdvUrbCanWrite(user.role, "datos")} /></section><section id="partner-businesses" tabIndex={-1}>{children}</section></main>;
}
