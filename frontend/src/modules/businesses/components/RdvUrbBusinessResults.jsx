import { HandCoins } from "lucide-react";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvButton from "../../../shared/components/ui/RdvButton.jsx";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvUrbBusinessFinance from "./RdvUrbBusinessFinance.jsx";
import { rdvUrbBusinessService as service } from "../services/rdvUrbBusinessService.js";

export default function RdvUrbBusinessResults({company,id,canWrite,distributions,financeMode,setFinanceMode,financeFilters,setFinanceFilters,open,saved,download}){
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
  return <div className="flex-1 overflow-auto p-3 space-y-4">
      <RdvUrbBusinessFinance
        companyId={company.id}
        businessId={id}
        onSaved={saved}
        canWrite={canWrite}
        mode={financeMode}
        onModeChange={setFinanceMode}
        filters={financeFilters}
        onFilter={setFinanceFilters}
        onDistribute={() => open({ type: "distribution" })}
      />
      <section id="business-profits" tabIndex={-1} className="space-y-3">
        <div className="flex flex-wrap justify-between gap-3">
          <RdvSectionHeading icon={HandCoins}>Repartos y pagos</RdvSectionHeading>
          {canWrite && !financeMode && (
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
                canWrite && !financeMode && Number(row.balance) > 0 ? (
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
  </div>;
}
