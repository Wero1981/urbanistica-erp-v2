/** Adjuntos con guardado inmediato para representantes y vista de consulta. */
import useRdvUrbCompanyDocuments from "../../hooks/useRdvUrbCompanyDocuments.js";
import RdvUrbCompanyDocumentFields from "./RdvUrbCompanyDocumentFields.jsx";

export default function RdvUrbCompanyDocuments({ companyId, representativeId = null, partnerId = null, readOnly = false }) {
  const controller = useRdvUrbCompanyDocuments(companyId, representativeId, readOnly, false, partnerId);
  return <RdvUrbCompanyDocumentFields controller={controller} representativeId={representativeId} partnerId={partnerId} />;
}
