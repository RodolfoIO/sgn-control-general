import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatInventoryCurrency,
  formatInventoryDate,
} from "@/features/inventory/format";
import { useInventorySummaryQuery } from "@/queries/inventory/useInventoryQuery";
import { CircleDollarSign, FileClock, Package, Route } from "lucide-react";
import {
  InventoryEmptyState,
  InventoryErrorState,
  InventoryLoadingState,
} from "../components/InventoryPageState";

const InventoryDashboardPage = () => {
  const summaryQuery = useInventorySummaryQuery();

  if (summaryQuery.isLoading) return <InventoryLoadingState />;
  if (summaryQuery.isError || !summaryQuery.data) {
    return <InventoryErrorState onRetry={() => void summaryQuery.refetch()} />;
  }

  const summary = summaryQuery.data;
  const metrics = [
    {
      label: "Bienes registrados",
      value: summary.totalAssets.toLocaleString("es-GT"),
      icon: Package,
    },
    {
      label: "Valor acumulado",
      value: formatInventoryCurrency(summary.totalValue),
      icon: CircleDollarSign,
    },
    {
      label: "Traslados recientes",
      value: summary.recentTransfers.length.toString(),
      icon: Route,
    },
    {
      label: "Documentación pendiente",
      value: summary.pendingDocumentation.length.toString(),
      icon: FileClock,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label}>
            <CardContent className="flex items-start justify-between p-5">
              <div>
                <p className="text-sm text-muted-foreground">{metric.label}</p>
                <p className="mt-2 text-2xl font-semibold">{metric.value}</p>
              </div>
              <metric.icon className="h-5 w-5 text-primary" aria-hidden="true" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <SummaryTable title="Por tipo de bien" rows={summary.byType} />
        <SummaryTable title="Por instalación" rows={summary.byFacility} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Últimos traslados</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {summary.recentTransfers.length === 0 ? (
              <InventoryEmptyState message="Aún no existen traslados confirmados." />
            ) : summary.recentTransfers.map((transfer) => (
              <div key={transfer.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <strong>{transfer.correlation}</strong>
                  <span className="text-sm text-muted-foreground">
                    {formatInventoryDate(transfer.transferDate)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {transfer.destinationFacilityName} · {transfer.assetCount} bienes
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Documentación pendiente</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {summary.pendingDocumentation.length === 0 ? (
              <InventoryEmptyState message="No hay vales con documentación pendiente." />
            ) : summary.pendingDocumentation.map((voucher) => (
              <div key={voucher.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <strong>{voucher.correlation}</strong>
                  <span className="text-sm text-muted-foreground">
                    {formatInventoryDate(voucher.transferDate)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-amber-700">
                  {[voucher.digitalSentDate, voucher.physicalReceiptDate,
                    voucher.purchasesDeliveryDate, voucher.documentUrl]
                    .filter(Boolean).length} de 4 requisitos completos
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const SummaryTable = ({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ id: string; name: string; quantity: number; value: number }>;
}) => (
  <Card>
    <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
    <CardContent className="overflow-x-auto">
      <table className="w-full min-w-96 text-sm">
        <thead><tr className="border-b text-left text-muted-foreground">
          <th className="pb-2 font-medium">Nombre</th>
          <th className="pb-2 text-right font-medium">Cantidad</th>
          <th className="pb-2 text-right font-medium">Valor</th>
        </tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b last:border-0">
              <td className="py-3">{row.name || "Sin nombre"}</td>
              <td className="py-3 text-right">{row.quantity}</td>
              <td className="py-3 text-right">{formatInventoryCurrency(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </CardContent>
  </Card>
);

export default InventoryDashboardPage;
