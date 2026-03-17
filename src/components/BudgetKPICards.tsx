import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/helpers/parseCurrency";
import {
  ClipboardList,
  TrendingUp,
  ShieldCheckIcon,
  MessageCircle,
  ShieldAlert,
} from "lucide-react";

interface ItemMetrics {
  cantidad: number;
  monto: number;
}

interface GastosMetrics {
  cantidadTotal: number;
  montoTotal: number;
  cajasChicas: ItemMetrics;
  serviciosBasicos: ItemMetrics;
  anulado: ItemMetrics;
  sub18: ItemMetrics;
  multianual: ItemMetrics;
  convenios: ItemMetrics;
  totalCodificado: number;
}

interface ViaticosMetrics {
  cantidadTotal: number;
  montoTotal: number;
  liquidado: ItemMetrics;
  anulado: ItemMetrics;
  enProceso: ItemMetrics;
  totalCodificado: number;
}

export interface ValeMetrics {
  cantidadTotal: number;
  montoTotal: number;
  liquidado: ItemMetrics;
  anulado: ItemMetrics;
  enEspera: ItemMetrics;
  totalCodificado: number;
}
export interface RequisitionMetrics {
  cantidadTotal: number;
  montoTotal: number;
  rechazadas: ItemMetrics;
  enProceso: ItemMetrics;
  enAprobacion: ItemMetrics;
  finalizadas: ItemMetrics;
  totalCodificado: number;
}

interface KPIProps {
  metrics: {
    totalPresupuesto: number;
    totalTraslado: number;
    infoRequisiciones: RequisitionMetrics;
    infoVales: ValeMetrics;
    infoViaticos: ViaticosMetrics;
    infoGastos: GastosMetrics;
    infoCompromisos: number;
  };
  year: number;
}

export function BudgetKPICards({ metrics, year }: KPIProps) {
  const totalCodificado =
    metrics.infoRequisiciones.totalCodificado +
    metrics.infoVales.totalCodificado +
    metrics.infoViaticos.totalCodificado +
    metrics.infoGastos.totalCodificado;
  const totalDisponible = metrics.totalPresupuesto - metrics.totalTraslado;
  const totalComprometido =
    metrics.infoCompromisos -
    metrics.infoGastos.cajasChicas.monto -
    metrics.infoGastos.serviciosBasicos.monto -
    metrics.infoViaticos.liquidado.monto;
  const kpis = [
    {
      label: `Techo presupuestario asignado ${year}`,
      value: formatCurrency(metrics.totalPresupuesto),
      icon: ClipboardList,
      description: "Presupuesto asignado",
      accent: "text-green-500",
      bg: "bg-secondary",
    },
    {
      label: "Total traslados",
      value: formatCurrency(metrics.totalTraslado),
      icon: TrendingUp,
      description: "Total traslados de fondos",
      accent: "text-orange-400",
      bg: "bg-primary/10",
    },
    {
      label: "Techo disponible",
      value: formatCurrency(totalDisponible),
      icon: ShieldCheckIcon,
      description: "Presupuesto disponible",
      accent: "text-green-500",
      bg: "bg-chart-2/10",
    },
    {
      label: "Total codificado",
      value: formatCurrency(totalCodificado),
      icon: MessageCircle,
      description: "Total codificado",
      accent: "text-orange-400",
      bg: "bg-chart-3/10",
    },
    // {
    //   label: "Saldo",
    //   value: formatCurrency(totalDisponible - totalCodificado),
    //   icon: ShieldAlert,
    //   description: "Saldo disponible después de codificar",
    //   accent: "text-green-500",
    //   bg: "bg-chart-3/10",
    // },
    {
      label: `Reservado por compromisos ${year}`,
      value: formatCurrency(totalComprometido),
      icon: ShieldCheckIcon,
      description: "Total compromisos",
      accent: "text-purple-400",
      bg: "bg-chart-4/10",
    },
    {
      label: "Saldo real disponible",
      value: formatCurrency(totalDisponible - totalCodificado - totalComprometido),
      icon: ShieldCheckIcon,
      description: "Presupuesto para operar",
      accent: "text-blue-500",
      bg: "bg-chart-4/10",
    },
  ];

  return (
    <div className="grid gap-3 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
      {kpis.map((kpi) => (
        <Card key={kpi.label} className="border-border/50 bg-card py-0">
          <CardContent className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-lg font-medium text-muted-foreground">
                {kpi.label}
              </span>
              <div className={`rounded-md p-1.5 ${kpi.bg}`}>
                <kpi.icon className={`h-3.5 w-3.5 ${kpi.accent}`} />
              </div>
            </div>
            <div className={`text-2xl md:text-4xl font-bold tracking-tight ${kpi.accent}`}>
              {kpi.value}
            </div>
            <p className="text-[16px] text-muted-foreground leading-tight">
              {kpi.description}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
