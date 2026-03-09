import { LoaderModal } from "@/components/loader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useMemo, useState } from "react";
// import { DonutChart } from "@/components/CustomDonutChart";
// import { BarChart } from "@/components/CustomBarChart";
// import { RadarChart } from "@/components/CustomRadarChart";
// import { HorizontalBarChart } from "@/components/HorizontalBarChart";
import { BudgetKPICards } from "@/components/BudgetKPICards";
import { getBudgetAction } from "@/portal/actions/getBudget.action";
import type { BudgetInfo } from "@/interfaces/budgetInfo.interface";
import { getRequisiciones } from "@/portal/actions/getRequisiciones.action";
import { getVales } from "@/portal/actions/getVales.action";
import { formatCurrency } from "@/helpers/parseCurrency";
import type { Gasto } from "@/interfaces/gastos.interface";
import type { Viatico } from "@/interfaces/viatico.interface";
import type { Vale } from "@/interfaces/vale.interface";
import type { Requisition } from "@/interfaces/requisition.interface";
import { getViaticos } from "@/portal/actions/getViaticos.action";
import { getGastos } from "@/portal/actions/getGastos.action";
import { getRequisitionMetrics } from "@/helpers/getRequisitionMetrics";
import { getValeMetrics } from "@/helpers/getValeMetrics";
import { getViaticosMetrics } from "@/helpers/getViaticosMetrics";
import { getGastosMetrics } from "@/helpers/getGastosMetrics";

export interface BudgetPageData extends BudgetInfo {
  requisiciones: Requisition[];
  vales: Vale[];
  viaticos: Viatico[];
  gastos: Gasto[];
}

export const defaultBudgetInfo: BudgetPageData = {
  presupuestoAsignado: [],
  trasladoFondos: [],
  estadoRequisiciones: [],
  categoriaGastos: [],
  estadoVales: [],
  estadoViaticos: [],
  requisiciones: [],
  vales: [],
  viaticos: [],
  gastos: [],
  compromisosPresupuestarios: [],
};

export const BudgetPage = () => {
  const [data, setData] = useState<BudgetPageData>(defaultBudgetInfo);
  const [loading, setLoading] = useState(true);
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        const budgetRes = await getBudgetAction();

        const [reqRes, valRes, viaRes, gasRes] = await Promise.all([
          getRequisiciones(budgetRes.estadoRequisiciones),
          getVales(budgetRes.estadoVales),
          getViaticos(budgetRes.estadoViaticos),
          getGastos(budgetRes.categoriaGastos),
        ]);

        setData({
          ...budgetRes,
          requisiciones: reqRes ?? [],
          vales: valRes ?? [],
          viaticos: viaRes ?? [],
          gastos: gasRes ?? [],
        });
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const years = useMemo(() => {
    if (!data) return [];

    return Array.from(
      new Set(data.presupuestoAsignado.map((item) => item.anio)),
    ).sort((a, b) => b - a);
  }, [data]);

  function groupByYear(data: BudgetPageData): Record<number, BudgetPageData> {
    const grouped: Record<number, BudgetPageData> = {};

    // 1️⃣ Obtener todos los años únicos de las entidades que tienen `anio`
    const years = new Set<number>();

    [
      ...data.presupuestoAsignado,
      ...data.trasladoFondos,
      ...data.requisiciones,
      ...data.vales,
      ...data.viaticos,
      ...data.gastos,
    ].forEach((item) => {
      years.add(item.anio);
    });

    // 2️⃣ Crear estructura por cada año
    years.forEach((year) => {
      grouped[year] = {
        presupuestoAsignado: data.presupuestoAsignado.filter(
          (i) => i.anio === year,
        ),
        trasladoFondos: data.trasladoFondos.filter((i) => i.anio === year),
        estadoRequisiciones: data.estadoRequisiciones,
        categoriaGastos: data.categoriaGastos,
        estadoVales: data.estadoVales,
        estadoViaticos: data.estadoViaticos,
        compromisosPresupuestarios: data.compromisosPresupuestarios?.filter((i) => i.anio === year),

        requisiciones: data.requisiciones.filter((i) => i.anio === year),
        vales: data.vales.filter((i) => i.anio === year),
        viaticos: data.viaticos.filter((i) => i.anio === year),
        gastos: data.gastos.filter((i) => i.anio === year),
      };
    });

    return grouped;
  }

  const grouped = useMemo(() => groupByYear(data), [data]);
  const metrics = useMemo(() => {
    const filteredData = grouped[selectedYear] ?? defaultBudgetInfo;

    return {
      totalPresupuesto: filteredData.presupuestoAsignado.reduce(
        (sum, item) => sum + item.presupuesto,
        0,
      ),

      totalTraslado: filteredData.trasladoFondos.reduce(
        (sum, item) => sum + item.monto,
        0,
      ),

      infoRequisiciones: getRequisitionMetrics(filteredData.requisiciones),

      infoVales: getValeMetrics(filteredData.vales),

      infoViaticos: getViaticosMetrics(filteredData.viaticos),

      infoGastos: getGastosMetrics(filteredData.gastos),

      infoCompromisos: filteredData.compromisosPresupuestarios?.reduce(
        (sum, item) => sum + item.monto,
        0,
      ),
    };
  }, [grouped, selectedYear]);
  console.log(metrics);
  return (
    <>
      <div className="mb-4 w-45 bg-white p-2 rounded-md flex items-center justify-end gap-2">
        <Select
          value={selectedYear.toString()}
          onValueChange={(value) => setSelectedYear(Number(value))}
        >
          <SelectTrigger className="w-45">
            <SelectValue placeholder="Selecciona un año" />
          </SelectTrigger>

          <SelectContent>
            {years.map((year) => (
              <SelectItem key={year} value={year.toString()}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <BudgetKPICards metrics={metrics} year={selectedYear} />

      <br />
      {`Gastos ${formatCurrency(metrics.infoGastos.totalCodificado) ?? 0}`}
      <br />
      {`(Cajas chicas ${formatCurrency(metrics.infoGastos.cajasChicas.monto) ?? 0} codificados ${metrics.infoGastos.cajasChicas.cantidad} total ${metrics.infoGastos.cajasChicas.cantidad} ) (Servicios básicos ${formatCurrency(metrics.infoGastos.serviciosBasicos.monto) ?? 0} codificados ${metrics.infoGastos.serviciosBasicos.cantidad} total ${metrics.infoGastos.serviciosBasicos.cantidad} ) (Subgrupo 18 ${formatCurrency(metrics.infoGastos.sub18.monto) ?? 0} codificados ${metrics.infoGastos.sub18.cantidad} total ${metrics.infoGastos.sub18.cantidad} ) (Multianual ${formatCurrency(metrics.infoGastos.multianual.monto) ?? 0} codificados ${metrics.infoGastos.multianual.cantidad} total ${metrics.infoGastos.multianual.cantidad} ) (Convenios CIDEQ ${formatCurrency(metrics.infoGastos.convenios.monto) ?? 0}`}
      <hr />
      {`Requisiciones ${formatCurrency(metrics.infoRequisiciones.totalCodificado) ?? 0}`}
      <br />
      {`(En proceso ${formatCurrency(metrics.infoRequisiciones.enProceso.monto) ?? 0} codificadas ${metrics.infoRequisiciones.enProceso.cantidad} total ${metrics.infoRequisiciones.enProceso.cantidad} ) (En aprobacion ${formatCurrency(metrics.infoRequisiciones.enAprobacion.monto) ?? 0} codificadas ${metrics.infoRequisiciones.enAprobacion.cantidad} total ${metrics.infoRequisiciones.enAprobacion.cantidad} ) (Finalizadas ${formatCurrency(metrics.infoRequisiciones.finalizadas.monto) ?? 0} codificadas ${metrics.infoRequisiciones.finalizadas.cantidad} total ${metrics.infoRequisiciones.finalizadas.cantidad} ) (Rechazadas ${formatCurrency(metrics.infoRequisiciones.rechazadas.monto) ?? 0}`}
      <hr />
      {`Vales ${formatCurrency(metrics.infoVales.totalCodificado) ?? 0} codificados ${metrics.infoVales.liquidado.cantidad} `}
      <br />
      {`(En espera ${formatCurrency(metrics.infoVales.enEspera.monto) ?? 0} codificados ${metrics.infoVales.enEspera.cantidad} total ${metrics.infoVales.enEspera.monto} ) (Liquidado ${formatCurrency(metrics.infoVales.liquidado.monto) ?? 0} codificados ${metrics.infoVales.liquidado.cantidad} total ${metrics.infoVales.liquidado.cantidad} ) (Anulado ${formatCurrency(metrics.infoVales.anulado.monto) ?? 0} codificados ${metrics.infoVales.anulado.cantidad} total ${metrics.infoVales.anulado.cantidad} )`}
      <hr />
      {`Viáticos ${formatCurrency(metrics.infoViaticos.totalCodificado) ?? 0} codificados ${metrics.infoViaticos.liquidado.cantidad} `}
      <br />
      {`(En proceso ${formatCurrency(metrics.infoViaticos.enProceso.monto) ?? 0} codificados ${metrics.infoViaticos.enProceso.cantidad} total ${metrics.infoViaticos.enProceso.cantidad} ) (Liquidado ${formatCurrency(metrics.infoViaticos.liquidado.monto) ?? 0} codificados ${metrics.infoViaticos.liquidado.cantidad} total ${metrics.infoViaticos.liquidado.cantidad} ) (Anulado ${formatCurrency(metrics.infoViaticos.anulado.monto) ?? 0} codificados ${metrics.infoViaticos.anulado.cantidad} total ${metrics.infoViaticos.anulado.cantidad} )`}
      <hr />
      <LoaderModal open={loading} />
    </>
  );
};
