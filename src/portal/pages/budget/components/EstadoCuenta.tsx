import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import {
  ClipboardList,
  HandCoins,
  Plane,
  ReceiptText,
  Settings2,
} from "lucide-react";

import { BudgetKPICards } from "@/components/BudgetKPICards";
import { CustomChart } from "@/components/CustomChart";
import { LoaderModal } from "@/components/loader";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import YearSelector from "@/components/YearSelector";
import { getGastosMetrics } from "@/helpers/getGastosMetrics";
import { getRequisitionMetrics } from "@/helpers/getRequisitionMetrics";
import { getValeMetrics } from "@/helpers/getValeMetrics";
import { getViaticosMetrics } from "@/helpers/getViaticosMetrics";
import { formatCurrency } from "@/helpers/parseCurrency";
import { useBudgetDashboard } from "@/hooks/useBudgetDashboard";
import { Button } from "@/components/ui/button";

interface ChartDatum extends Record<string, unknown> {
  label: string;
  value: number;
  tooltipValue: number;
}

interface BudgetChartCardProps {
  title: string;
  description: string;
  icon: ReactNode;
  documents: number;
  codedAmount: number;
  data: ChartDatum[];
  colors: string[];
  formatAsCurrency?: boolean;
}

const REQUISITION_STATUS_ORDER = [
  "Finalizada",
  "En proceso",
  "Rechazada/Anulada",
  "Aprobación",
];
const VALE_STATUS_ORDER = ["Liquidado", "En espera", "Anulado"];
const VIATICO_STATUS_ORDER = ["Liquidado", "En proceso", "Anulado"];

const STATUS_COLORS: Record<string, string> = {
  Finalizada: "#2A9D8F",
  Liquidado: "#2A9D8F",
  "En proceso": "#E9C46A",
  "En espera": "#E9C46A",
  "Rechazada/Anulada": "#E76F51",
  Anulado: "#E76F51",
  Aprobación: "#F4A261",
};

const EXPENSE_COLORS = [
  "#264653",
  "#2A9D8F",
  "#E9C46A",
  "#F4A261",
  "#E76F51",
];

function getOrderedStatusData<T>(
  items: T[],
  getStatus: (item: T) => string,
  getAmount: (item: T) => number,
  statusOrder: string[],
): ChartDatum[] {
  const counts = items.reduce<Record<string, number>>((acc, item) => {
    const status = getStatus(item);
    acc[status] = (acc[status] ?? 0) + 1;
    return acc;
  }, {});
  const amounts = items.reduce<Record<string, number>>((acc, item) => {
    const status = getStatus(item);
    acc[status] = (acc[status] ?? 0) + getAmount(item);
    return acc;
  }, {});
  const knownStatuses = new Set(statusOrder);
  const unknownStatuses = Object.keys(counts)
    .filter((status) => !knownStatuses.has(status))
    .sort((a, b) => a.localeCompare(b, "es"));

  return [...statusOrder, ...unknownStatuses].map((status) => ({
    label: status,
    value: counts[status] ?? 0,
    tooltipValue: amounts[status] ?? 0,
  }));
}

function getStatusColors(data: ChartDatum[]) {
  return data.map((item) => STATUS_COLORS[item.label] ?? "#264653");
}

function BudgetChartCard({
  title,
  description,
  icon,
  documents,
  codedAmount,
  data,
  colors,
  formatAsCurrency = false,
}: BudgetChartCardProps) {
  const chartHeight = Math.min(360, Math.max(260, data.length * 56));

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-col gap-4 border-b bg-muted/20 px-4 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            {icon}
          </div>
          <div className="min-w-0">
            <CardTitle className="text-lg">{title}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:gap-3">
          <div className="min-w-0 rounded-lg border bg-background/80 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Documentos
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums">{documents}</p>
          </div>
          <div className="min-w-0 rounded-lg border bg-background/80 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Monto codificado
            </p>
            <p className="mt-1 wrap-break-word text-base font-bold tabular-nums sm:text-lg">
              {formatCurrency(codedAmount)}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6">
        <div style={{ height: chartHeight }}>
          <CustomChart
            type="horizontalBar"
            data={data}
            labelKey="label"
            valueKey="value"
            title={formatAsCurrency ? "Monto" : "Documentos"}
            tooltipValueKey="tooltipValue"
            tooltipTitle={formatAsCurrency ? "Documentos" : "Monto"}
            tooltipFormatAsCurrency={!formatAsCurrency}
            colors={colors}
            hideXAxisLabels
            hideGrid
            formatAsCurrency={formatAsCurrency}
          />
        </div>
      </CardContent>
    </Card>
  );
}

const EstadoCuenta = () => {
  const { data, loading } = useBudgetDashboard();
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );

  const years = useMemo(() => {
    if (!data) return [];

    const availableYears = new Set<number>();
    [
      ...data.presupuestoAsignado,
      ...data.trasladoFondos,
      ...data.requisiciones,
      ...data.vales,
      ...data.viaticos,
      ...data.gastos,
    ].forEach((item) => {
      if (item.anio) {
        availableYears.add(item.anio);
      }
    });

    return [...availableYears].sort((a, b) => b - a);
  }, [data]);

  const dashboard = useMemo(() => {
    if (!data) return null;

    const requisiciones = data.requisiciones.filter(
      (item) => item.anio === selectedYear,
    );
    const vales = data.vales.filter((item) => item.anio === selectedYear);
    const viaticos = data.viaticos.filter(
      (item) => item.anio === selectedYear,
    );
    const gastos = data.gastos.filter((item) => item.anio === selectedYear);

    const requisitionData = getOrderedStatusData(
      requisiciones,
      (item) => item.estadoGeneral,
      (item) => item.totalReal ?? item.totalEstimado,
      REQUISITION_STATUS_ORDER,
    );
    const valeData = getOrderedStatusData(
      vales,
      (item) => item.estado_general,
      (item) => item.totalEstimado,
      VALE_STATUS_ORDER,
    );
    const viaticoData = getOrderedStatusData(
      viaticos,
      (item) => item.estado_general,
      (item) => item.costoViaticos,
      VIATICO_STATUS_ORDER,
    );
    const gastoData = Object.entries(
      gastos.reduce<
        Record<string, { amount: number; documents: number }>
      >((acc, gasto) => {
        if (gasto.categoria === "Anulado") return acc;
        const current = acc[gasto.categoria] ?? {
          amount: 0,
          documents: 0,
        };
        acc[gasto.categoria] = {
          amount: current.amount + gasto.totalGasto,
          documents: current.documents + 1,
        };
        return acc;
      }, {}),
    )
      .map(([categoria, metrics]) => ({
        label: categoria,
        value: metrics.amount,
        tooltipValue: metrics.documents,
      }))
      .sort((a, b) => b.value - a.value);

    return {
      requisitionData,
      valeData,
      viaticoData,
      gastoData,
      requisitionMetrics: getRequisitionMetrics(requisiciones),
      valeMetrics: getValeMetrics(vales),
      viaticoMetrics: getViaticosMetrics(viaticos),
      gastoMetrics: getGastosMetrics(gastos),
    };
  }, [data, selectedYear]);

  if (!data || !dashboard) {
    return <LoaderModal open />;
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button asChild variant="outline">
          <Link to="/home/presupuesto/datos">
            <Settings2 />
            Administrar datos
          </Link>
        </Button>
      </div>
      <YearSelector
        setYear={setSelectedYear}
        selectedYear={selectedYear}
        years={years}
      />

      <BudgetKPICards data={data} selectedYear={selectedYear} />

      <div className="-mx-16 mt-4 grid grid-cols-1 gap-4 sm:mx-0 xl:grid-cols-2">
        <BudgetChartCard
          title="Requisiciones"
          description="Distribución de documentos por estado"
          icon={<ClipboardList className="size-5" />}
          documents={dashboard.requisitionMetrics.cantidadTotal}
          codedAmount={dashboard.requisitionMetrics.totalCodificado}
          data={dashboard.requisitionData}
          colors={getStatusColors(dashboard.requisitionData)}
        />
        <BudgetChartCard
          title="Vales"
          description="Distribución de documentos por estado"
          icon={<ReceiptText className="size-5" />}
          documents={dashboard.valeMetrics.cantidadTotal}
          codedAmount={dashboard.valeMetrics.totalCodificado}
          data={dashboard.valeData}
          colors={getStatusColors(dashboard.valeData)}
        />
        <BudgetChartCard
          title="Viáticos"
          description="Distribución de documentos por estado"
          icon={<Plane className="size-5" />}
          documents={dashboard.viaticoMetrics.cantidadTotal}
          codedAmount={dashboard.viaticoMetrics.totalCodificado}
          data={dashboard.viaticoData}
          colors={getStatusColors(dashboard.viaticoData)}
        />
        <BudgetChartCard
          title="Gastos"
          description="Monto ejecutado por categoría, de mayor a menor"
          icon={<HandCoins className="size-5" />}
          documents={dashboard.gastoMetrics.cantidadTotal}
          codedAmount={dashboard.gastoMetrics.totalCodificado}
          data={dashboard.gastoData}
          colors={dashboard.gastoData.map(
            (_, index) =>
              EXPENSE_COLORS[index] ??
              EXPENSE_COLORS[EXPENSE_COLORS.length - 1],
          )}
          formatAsCurrency
        />
      </div>

      <LoaderModal open={loading} />
    </>
  );
};

export default EstadoCuenta;
