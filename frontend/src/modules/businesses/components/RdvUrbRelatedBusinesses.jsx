import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanAccess } from "../../../core/permissions/RDV_URB_ROLES.js";
import { BriefcaseBusiness } from "lucide-react";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { useRdvUrbCompany } from "../../companies/index.js";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import { rdvUrbBusinessService } from "../services/rdvUrbBusinessService.js";

export default function RdvUrbRelatedBusinesses({ partner = false }) {
  const { activeCompany } = useRdvUrbCompany();
  const { id } = useParams();
  const { user } = useRdvUrbAuth();
  if (!rdvUrbCanAccess(user.role, "negocios")) return null;
  return <RdvUrbRelatedBusinessRecords key={`${activeCompany.id}-${id}-${partner}`} companyId={activeCompany.id} id={id} partner={partner} />;
}

function RdvUrbRelatedBusinessRecords({ companyId, id, partner }) {
  const { user } = useRdvUrbAuth();
  const query = useRdvUrbBusinessQuery(useCallback(() => partner ? rdvUrbBusinessService.partnerSummary(companyId, id) : rdvUrbBusinessService.list(companyId, { property: id }), [companyId, id, partner]));
  const columns = [{ key: "name", header: "Negocio", render: (row) => <Link className="underline" to={`/negocios/${row.id}`}>{row.name}</Link> }];
  if (partner) columns.push({ key: "percentage", header: "% vigente" });
  if (partner && rdvUrbCanAccess(user.role, "finanzas")) columns.push({ key: "amount", header: "Le corresponde" }, { key: "paid", header: "Pagado" }, { key: "balance", header: "Saldo pendiente" });
  return <section className="space-y-3"><RdvSectionHeading icon={BriefcaseBusiness} shortcut={partner ? "Alt+3" : undefined}>Negocios relacionados</RdvSectionHeading><RdvDataTable columns={columns} data={query.data ?? []} loading={query.loading} error={query.error} emptyTitle="Sin negocios relacionados" />{query.error && <RdvButton onClick={query.reload}>Reintentar</RdvButton>}</section>;
}
