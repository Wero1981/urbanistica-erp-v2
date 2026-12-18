import useRdvUrbCompanyRecords from "../../../hooks/useRdvUrbCompanyRecords.js";
import { rdvUrbCompanyAddressService } from "../../../services/rdvUrbCompanyDataService.js";

export default function RdvUrbCompanyRelationsView({ companyId }) {
  const addresses = useRdvUrbCompanyRecords(companyId, rdvUrbCompanyAddressService);
  const primary = addresses.records.find((record) => record.is_primary) || addresses.records.find((record) => record.address_type === "fiscal");

  return (
    <>
      {addresses.error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{addresses.error}</p>}

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Domicilio</h2>
        {addresses.loading && <p className="mt-4 text-sm text-slate-500">Cargando...</p>}
        {!addresses.loading && !primary && <p className="mt-4 text-sm font-medium text-amber-600">Pendiente de captura</p>}
        <div className="mt-2 rdv-urb-grid">
          {(primary ? [primary] : []).map((address) => (
            <article key={address.id} className="rounded-xl border border-slate-200 p-4">
              <p className="font-medium capitalize">{address.address_type}{address.is_primary ? " · Principal" : ""}</p>
              <p className="mt-1 text-sm text-slate-600">{address.street} {address.exterior_number}{address.interior_number ? ` Int. ${address.interior_number}` : ""}</p>
              <p className="text-sm text-slate-600">{address.neighborhood}, C.P. {address.postal_code}</p>
              <p className="text-sm text-slate-600">{address.municipality}, {address.state}, {address.country}</p>
              {address.references && <p className="mt-2 text-sm text-slate-500">{address.references}</p>}
            </article>
          ))}
        </div>
      </section>

    </>
  );
}
