import { useCallback, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useRdvUrbCompany } from "../../companies/index.js";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import useRdvCaptureShortcuts from "../../../core/navigation/hooks/useRdvCaptureShortcuts.js";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";
import RdvUrbBusinessForm from "../components/RdvUrbBusinessForm.jsx";
import RdvUrbBusinessParticipationForm from "../components/RdvUrbBusinessParticipationForm.jsx";
import RdvUrbBusinessDistributionForm from "../components/RdvUrbBusinessDistributionForm.jsx";
import RdvUrbBusinessPaymentForm from "../components/RdvUrbBusinessPaymentForm.jsx";
import useRdvUrbParticipationSummary
  from "../hooks/useRdvUrbParticipationSummary.js";

import RdvUrbParticipationSummary
  from "../components/RdvUrbParticipationSummary.jsx";
import RdvUrbBusinessFinance from "../components/RdvUrbBusinessFinance.jsx";

const RDV_URB_BUSINESS_SECTIONS = [
  { key: "general", label: "Datos del negocio" },
  { key: "partners", label: "Socios" },
  { key: "profits", label: "Utilidades" },
  { key: "finance", label: "Ingresos y gastos" },
];

export default function RdvUrbBusinessPage({ create = false }) {
  const { activeCompany } = useRdvUrbCompany();
  const { role } = useRdvUrbAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = rdvUrbCanWrite(role);
  if (create && !canWrite) return <Navigate to="/negocios" replace />;
  if (create)
    return (
      <RdvUrbBusinessForm
        key={activeCompany.id}
        company={activeCompany}
        onCancel={() => navigate("/negocios")}
        onSaved={(record) => navigate(`/negocios/${record.id}`)}
      />
    );
  if (id)
    return (
      <RdvUrbBusinessDetail
        key={`${activeCompany.id}-${id}`}
        company={activeCompany}
        id={id}
        canWrite={canWrite}
      />
    );
  return (
    <RdvUrbBusinessList
      key={activeCompany.id}
      companyId={activeCompany.id}
      canWrite={canWrite}
    />
  );
}

function RdvUrbBusinessList({ companyId, canWrite }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const query = useRdvUrbBusinessQuery(
    useCallback(() => service.list(companyId), [companyId]),
  );

  useRdvCaptureShortcuts({
    scope: "business.list",
    onNew: canWrite ? () => navigate("/negocios/nuevo") : undefined,
  });

  return (
    <main className="space-y-5">
      <h1 className="text-2xl font-bold">Negocios</h1>
      <RdvDataTable
        caption="Negocios de la empresa"
        loading={query.loading}
        error={query.error}
        emptyTitle="No hay negocios registrados"
        data={(query.data ?? []).filter((row) =>
          row.name
            .toLocaleLowerCase("es-MX")
            .includes(search.toLocaleLowerCase("es-MX")),
        )}
        toolbar={
          <>
            <RdvInput
              type="search"
              aria-label="Buscar negocio"
              placeholder="Buscar negocio"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {canWrite && (
              <RdvButton onClick={() => navigate("/negocios/nuevo")}>
                Nuevo negocio · Alt+N
              </RdvButton>
            )}
          </>
        }
        columns={[
          { key: "name", header: "Nombre" },
          {
            key: "business_type_name",
            header: "Tipo de negocio",
            render: (row) => row.business_type_name ?? "Sin tipo asignado",
          },
          { key: "company_name", header: "Empresa" },
          {
            key: "actions",
            header: "Acciones",
            render: (row) => (
              <Link className="underline" to={`/negocios/${row.id}`}>
                Ver información
              </Link>
            ),
          },
        ]}
      />
      {query.error && <RdvButton onClick={query.reload}>Reintentar</RdvButton>}
    </main>
  );
}

function RdvUrbBusinessDetail({ company, id, canWrite }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [financeMode, setFinanceMode] = useState(null);
  const [financeFilters, setFinanceFilters] = useState({});
  const [message, setMessage] = useState("");
  const download = useRdvUrbBusinessMutation();
  const query = useRdvUrbBusinessQuery(
    useCallback(async () => {
      const [record, participations, distributions] = await Promise.all([
        service.get(company.id, id),
        service.participations(company.id, id),
        service.distributions(company.id, id),
      ]);
      return { record, participations, distributions };
    }, [company.id, id]),
  );
  const participationSummary = useRdvUrbParticipationSummary(
    company.id,
    id,
  );
  useRdvCaptureShortcuts({
    scope: "business.detail",
    busy: Boolean(form || financeMode),
    sections: RDV_URB_BUSINESS_SECTIONS,
    onSection: (key) => {
      const el = document.getElementById(`business-${key}`);
      el?.focus();
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    onNew: canWrite ? () => navigate("/negocios/nuevo") : undefined,
    onCancel: () => navigate("/negocios"),
  });
  function saved() {
    setMessage("Registro guardado correctamente.");
    setForm(null);

    query.reload();
    participationSummary.reload();
  }
  function open(value) {
    setMessage("");
    setFinanceMode(null);
    setForm(value);
  }
  const cancel = () => setForm(null);
  if (query.loading) return <p role="status">Cargando negocio…</p>;
  if (query.error)
    return (
      <section role="alert">
        <p>{query.error}</p>
        <RdvButton onClick={query.reload}>Reintentar</RdvButton>
        <Link to="/negocios" className="ml-4 underline">
          Volver
        </Link>
      </section>
    );
  const { record, participations, distributions } = query.data;
  if (form && canWrite) {
    const props = {
      companyId: company.id,
      businessId: id,
      onSaved: saved,
      onCancel: cancel,
    };
    if (form.type === "general")
      return (
        <RdvUrbBusinessForm
          company={company}
          record={record}
          onSaved={saved}
          onCancel={cancel}
        />
      );
    if (form.type === "participation")
      return (
        <RdvUrbBusinessParticipationForm {...props} record={form.record} />
      );
    if (form.type === "distribution")
      return <RdvUrbBusinessDistributionForm {...props} period={financeFilters} />;
    if (form.type === "payment")
      return (
        <RdvUrbBusinessPaymentForm
          {...props}
          allocation={form.allocation}
          periodEnd={form.periodEnd}
        />
      );
  }
  const rows = distributions.flatMap((distribution) =>
    distribution.allocations.map((allocation) => ({
      ...allocation,
      period: `${distribution.period_start} al ${distribution.period_end}`,
      periodEnd: distribution.period_end,
      distributionId: distribution.id,
      total: distribution.total,
    })),
  );
  const total = (field) => {
    const cents = rows.reduce(
      (sum, row) => sum + BigInt(row[field].replace(".", "")),
      0n,
    );
    return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
  };
  return (
    <main className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Negocios · Información</p>
          <h1 className="text-2xl font-bold">{record.name}</h1>
        </div>
        <Link className="underline" to="/negocios">
          Volver al listado
        </Link>
      </header>
      {message && (
        <p role="status" className="text-green-700">
          {message}
        </p>
      )}
      {download.error && (
        <p role="alert" className="text-red-700">
          {download.error}
        </p>
      )}
      <section
        id="business-general"
        tabIndex={-1}
        className="space-y-3 rounded-2xl border border-border bg-white p-5"
      >
        <div className="flex flex-wrap justify-between gap-3">
          <h2 className="text-lg font-semibold">Datos del negocio · Alt+1</h2>
          {canWrite && (
            <RdvButton
              variant="secondary"
              onClick={() => open({ type: "general" })}
            >
              Editar información
            </RdvButton>
          )}
        </div>

        <p>
          {record.business_type_name ?? "Sin tipo asignado"}
          {" · "}
          {record.company_name}
        </p>

        <div className="flex flex-wrap gap-3">
          {record.properties.length ? (
            record.properties.map((propertyId) => (
              <Link
                className="underline"
                key={propertyId}
                to={`/propiedades/inmuebles/${propertyId}`}
              >
                Ver inmueble #{propertyId}
              </Link>
            ))
          ) : (
            <p className="text-sm text-slate-500">Sin inmuebles vinculados.</p>
          )}
        </div>
      </section>
      <section id="business-partners" tabIndex={-1} className="space-y-3">
        <div className="flex flex-wrap justify-between gap-3">
          <h2 className="text-lg font-semibold">
            Socios e historial de participación · Alt+2
          </h2>
          {canWrite && (
            <RdvButton onClick={() => open({ type: "participation" })}>
              Registrar participación
            </RdvButton>
          )}
        </div>
        <RdvUrbParticipationSummary
              summary={participationSummary.data}
              loading={participationSummary.loading}
              error={participationSummary.error}
            />

            {participationSummary.error && (
              <RdvButton
                variant="secondary"
                onClick={participationSummary.reload}
              >
                Reintentar consulta
              </RdvButton>
            )}
        <RdvDataTable
          caption="Historial de participaciones"
          data={participations}
          emptyTitle="Sin participaciones"
          columns={[
            {
              key: "partner_name",
              header: "Socio",
              render: (row) => (
                <Link className="underline" to={`/datos/socios/${row.partner}`}>
                  {row.partner_name}
                </Link>
              ),
            },
            { key: "percentage", header: "%" },
            { key: "start_date", header: "Desde" },
            {
              key: "end_date",
              header: "Hasta",
              render: (row) => row.end_date || "Sin término",
            },
            {
              key: "actions",
              header: "Acciones",
              render: (row) => (
                <div className="flex flex-wrap gap-2">
                  {row.agreement_name && (
                    <RdvButton
                      variant="ghost"
                      disabled={download.busy}
                      onClick={() =>
                        download.run(() =>
                          service.download(
                            company.id,
                            id,
                            `participations/${row.id}/agreement/`,
                            row.agreement_name,
                          ),
                        )
                      }
                    >
                      Descargar acuerdo
                    </RdvButton>
                  )}
                  {canWrite && (
                    <RdvButton
                      variant="secondary"
                      onClick={() =>
                        open({ type: "participation", record: row })
                      }
                    >
                      Cerrar vigencia
                    </RdvButton>
                  )}
                </div>
              ),
            },
          ]}
        />
      </section>
      <RdvUrbBusinessFinance
        companyId={company.id}
        businessId={id}
        properties={record.properties}
        canWrite={canWrite}
        mode={financeMode}
        onModeChange={setFinanceMode}
        filters={financeFilters}
        onFilter={setFinanceFilters}
        onDistribute={() => open({ type: "distribution" })}
      />
      <section id="business-profits" tabIndex={-1} className="space-y-3">
        <div className="flex flex-wrap justify-between gap-3">
          <h2 className="text-lg font-semibold">Utilidades · Alt+3</h2>
          {canWrite && (
            <RdvButton onClick={() => open({ type: "distribution" })}>
              Registrar reparto
            </RdvButton>
          )}
        </div>
        <p>
          Repartido: ${total("amount")} · Pagado: ${total("paid")} · Pendiente:
          ${total("balance")}
        </p>
        <RdvDataTable
          caption="Repartos por socio"
          data={rows}
          emptyTitle="Sin repartos registrados"
          columns={[
            { key: "period", header: "Periodo" },
            { key: "total", header: "Total del reparto" },
            { key: "partner_name", header: "Socio" },
            { key: "percentage", header: "% aplicado" },
            { key: "amount", header: "Le corresponde" },
            { key: "paid", header: "Pagado" },
            { key: "balance", header: "Saldo" },
            {
              key: "actions",
              header: "Acciones",
              render: (row) =>
                canWrite && Number(row.balance) > 0 ? (
                  <RdvButton
                    onClick={() =>
                      open({
                        type: "payment",
                        allocation: row,
                        periodEnd: row.periodEnd,
                      })
                    }
                  >
                    Registrar pago
                  </RdvButton>
                ) : (
                  "—"
                ),
            },
          ]}
        />
        {rows.some((row) => row.payments.length) && (
          <details className="rounded-xl border border-border bg-white p-4">
            <summary className="cursor-pointer font-medium">
              Historial de pagos
            </summary>
            <RdvDataTable
              caption="Pagos registrados"
              data={rows.flatMap((row) =>
                row.payments.map((payment) => ({
                  ...payment,
                  partner_name: row.partner_name,
                  period: row.period,
                })),
              )}
              columns={[
                { key: "partner_name", header: "Socio" },
                { key: "period", header: "Periodo" },
                { key: "date", header: "Fecha" },
                { key: "amount", header: "Importe" },
                { key: "reference", header: "Referencia" },
                {
                  key: "receipt",
                  header: "Comprobante",
                  render: (row) =>
                    row.receipt_name ? (
                      <RdvButton
                        variant="ghost"
                        disabled={download.busy}
                        onClick={() =>
                          download.run(() =>
                            service.download(
                              company.id,
                              id,
                              `payments/${row.id}/receipt/`,
                              row.receipt_name,
                            ),
                          )
                        }
                      >
                        Descargar
                      </RdvButton>
                    ) : (
                      "Sin adjunto"
                    ),
                },
              ]}
            />
          </details>
        )}
      </section>
    </main>
  );
}
