/** Adjuntos con guardado inmediato para representantes y vista de consulta. */
import useRdvUrbCompanyDocuments from "../../hooks/useRdvUrbCompanyDocuments.js";
import RdvUrbCompanyDocumentFields from "./RdvUrbCompanyDocumentFields.jsx";

export default function RdvUrbCompanyDocuments({ companyId, representativeId = null, readOnly = false }) {
  const controller = useRdvUrbCompanyDocuments(companyId, representativeId, readOnly);
  return <RdvUrbCompanyDocumentFields controller={controller} representativeId={representativeId} />;
}
