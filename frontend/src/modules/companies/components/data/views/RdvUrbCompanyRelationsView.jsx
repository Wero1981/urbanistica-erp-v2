import { MapPin } from "lucide-react";
import RdvSectionHeading from "../../../../../shared/components/ui/RdvSectionHeading.jsx";
import useRdvUrbCompanyRecords from "../../../hooks/useRdvUrbCompanyRecords.js";
import { rdvUrbCompanyAddressService } from "../../../services/rdvUrbCompanyDataService.js";

export default function RdvUrbCompanyRelationsView({ companyId }) {
  const addresses = useRdvUrbCompanyRecords(companyId, rdvUrbCompanyAddressService);
  const primary = addresses.records.find((record) => record.is_primary) || addresses.records.find((record) => record.address_type === "fiscal");

  return (
    <>
      {addresses.error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{addresses.error}</p>}

      <section className="border-b border-border p-3">
        <RdvSectionHeading icon={MapPin}>Domicilio empresarial</RdvSectionHeading>
        {addresses.loading && <p className="mt-4 text-sm text-slate-500">Cargando...</p>}
        {!addresses.loading && !primary && <p className="mt-4 text-sm font-medium text-amber-600">Pendiente de captura</p>}
        <div className="mt-2 rdv-urb-grid">
          {(primary ? [primary] : []).map((address) => (
            <article key={address.id} className="min-w-0">
              <p className="font-medium capitalize">{address.address_type}{address.is_primary ? " · Principal" : ""}</p>
              <p className="mt-1 text-sm text-slate-600">{address.street} {address.exterior_number}{address.interior_number ? ` Int. ${address.interior_number}` : ""}</p>
              <p className="text-sm text-slate-600">{address.neighborhood}, C.P. {address.postal_code}</p>
              <p className="text-sm text-slate-600">{address.municipality}, {address.state}, {address.country}</p>
              {address.references && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-500">{address.references}</p>}
            </article>
          ))}
        </div>
      </section>

    </>
  );
}
