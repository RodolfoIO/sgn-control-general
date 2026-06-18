import { useMemo } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { getGastosMetrics } from "@/helpers/getGastosMetrics";
import { getRequisitionMetrics } from "@/helpers/getRequisitionMetrics";
import { getValeMetrics } from "@/helpers/getValeMetrics";
import { getViaticosMetrics } from "@/helpers/getViaticosMetrics";
import { formatCurrency } from "@/helpers/parseCurrency";
import type { PresupuestoAsignado, TrasladoFondo, EstadoRequisiciones, CategoriaGasto, EstadoVale, EstadoViatico, CompromisosPresupuestarios } from "@/interfaces/budgetInfo.interface";
import type { Gasto } from "@/interfaces/gastos.interface";
import type { Requisition } from "@/interfaces/requisition.interface";
import type { Vale } from "@/interfaces/vale.interface";
import type { Viatico } from "@/interfaces/viatico.interface";
import {
  ClipboardList,
  TrendingUp,
  ShieldCheckIcon,
  MessageCircle,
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

interface BudgetData {
  requisiciones: Requisition[];
  vales: Vale[];
  viaticos: Viatico[];
  gastos: Gasto[];
  presupuestoAsignado: PresupuestoAsignado[];
  trasladoFondos: TrasladoFondo[];
  estadoRequisiciones: EstadoRequisiciones[];
  categoriaGastos: CategoriaGasto[];
  estadoVales: EstadoVale[];
  estadoViaticos: EstadoViatico[];
  compromisosPresupuestarios: CompromisosPresupuestarios[];
};

interface KPIProps {
  data: BudgetData | null;
  selectedYear: number;
}

interface Metrics {
  totalPresupuesto: number;
  totalTraslado: number;
  infoRequisiciones: RequisitionMetrics;
  infoVales: ValeMetrics;
  infoViaticos: ViaticosMetrics;
  infoGastos: GastosMetrics;
  infoCompromisos: number;
};

export function BudgetKPICards({ data, selectedYear }: KPIProps) {

  const grouped = useMemo(() => {
    if (!data) return {};
    return groupByYear(data);
  }, [data]);
  
  function groupByYear(data: any) {
    const grouped: Record<number, any> = {};
    const years = new Set<number>();

    [
      ...data.presupuestoAsignado,
      ...data.trasladoFondos,
      ...data.requisiciones,
      ...data.vales,
      ...data.viaticos,
      ...data.gastos,
    ].forEach((item) => {
      if (item?.anio) {
        years.add(item.anio);
      }
    });

    years.forEach((year) => {
      grouped[year] = {
        presupuestoAsignado: data.presupuestoAsignado.filter(
          (i: any) => i.anio === year,
        ),
        trasladoFondos: data.trasladoFondos.filter((i: any) => i.anio === year),
        compromisosPresupuestarios:
          data.compromisosPresupuestarios?.filter(
            (i: any) => i.anio === year,
          ) ?? [],

        requisiciones: data.requisiciones.filter((i: any) => i.anio === year),
        vales: data.vales.filter((i: any) => i.anio === year),
        viaticos: data.viaticos.filter((i: any) => i.anio === year),
        gastos: data.gastos.filter((i: any) => i.anio === year),
      };
    });

    return grouped;
  }

  const metrics = useMemo<Metrics | null>(() => {
    if (!data || !selectedYear) return null;
  
    const filteredData = grouped[selectedYear];
  
    if (!filteredData) return null;
  
    return {
      totalPresupuesto: filteredData.presupuestoAsignado.reduce(
        (sum: number, item: any) => sum + item.presupuesto,
        0,
      ),
  
      totalTraslado: filteredData.trasladoFondos.reduce(
        (sum: number, item: any) => sum + item.monto,
        0,
      ),
  
      infoRequisiciones: getRequisitionMetrics(filteredData.requisiciones),
  
      infoVales: getValeMetrics(filteredData.vales),
  
      infoViaticos: getViaticosMetrics(filteredData.viaticos),
  
      infoGastos: getGastosMetrics(filteredData.gastos),
  
      infoCompromisos: filteredData.compromisosPresupuestarios.reduce(
        (sum: number, item: any) => sum + item.monto,
        0,
      ),
    };
  }, [grouped, selectedYear, data]);
  if (!metrics) {
    return null;
  }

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
      label: `Techo presupuestario asignado ${selectedYear}`,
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
      label: `Reservado por compromisos ${selectedYear}`,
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
          <CardContent className="flex flex-col gap-2 p-4 mt-4">
            <div className="flex items-center justify-between h-4">
              <span className="text-lg font-medium text-muted-foreground">
                {kpi.label}
              </span>
              <div className={`rounded-md p-1.5 ${kpi.bg}`}>
                <kpi.icon className={`h-3.5 w-3.5 ${kpi.accent}`} />
              </div>
            </div>
            <div className={`p-4 text-2xl md:text-4xl font-bold tracking-tight ${kpi.accent}`}>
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
