import { LoaderModal } from "@/components/loader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useEffect, useMemo, useState } from "react";

import { BudgetKPICards } from "@/components/BudgetKPICards";

import { formatCurrency } from "@/helpers/parseCurrency";

import { getRequisitionMetrics } from "@/helpers/getRequisitionMetrics";
import { getValeMetrics } from "@/helpers/getValeMetrics";
import { getViaticosMetrics } from "@/helpers/getViaticosMetrics";
import { getGastosMetrics } from "@/helpers/getGastosMetrics";

import { useBudgetDashboard } from "@/hooks/useBudgetDashboard";

export const BudgetPage = () => {
  const { data, loading } = useBudgetDashboard();

  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const grouped = useMemo(() => {
    if (!data) return {};
    console.log(data)
    return groupByYear(data);
  }, [data]);

  const years = useMemo(() => {
    return Object.keys(grouped)
      .map(Number)
      .sort((a, b) => b - a);
  }, [grouped]);

  useEffect(() => {
    if (years.length && selectedYear === null) {
      setSelectedYear(years[0]);
    }
  }, [years, selectedYear]);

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
          (i: any) => i.anio === year
        ),
        trasladoFondos: data.trasladoFondos.filter(
          (i: any) => i.anio === year
        ),
        compromisosPresupuestarios:
          data.compromisosPresupuestarios?.filter(
            (i: any) => i.anio === year
          ) ?? [],

        requisiciones: data.requisiciones.filter((i: any) => i.anio === year),
        vales: data.vales.filter((i: any) => i.anio === year),
        viaticos: data.viaticos.filter((i: any) => i.anio === year),
        gastos: data.gastos.filter((i: any) => i.anio === year),
      };
    });

    return grouped;
  }

  const metrics = useMemo(() => {
    if (!data || !selectedYear) return null;
  
    const filteredData = grouped[selectedYear];
  
    if (!filteredData) return null;
  
    return {
      totalPresupuesto: filteredData.presupuestoAsignado.reduce(
        (sum: number, item: any) => sum + item.presupuesto,
        0
      ),
  
      totalTraslado: filteredData.trasladoFondos.reduce(
        (sum: number, item: any) => sum + item.monto,
        0
      ),
  
      infoRequisiciones: getRequisitionMetrics(filteredData.requisiciones),
  
      infoVales: getValeMetrics(filteredData.vales),
  
      infoViaticos: getViaticosMetrics(filteredData.viaticos),
  
      infoGastos: getGastosMetrics(filteredData.gastos),
  
      infoCompromisos: filteredData.compromisosPresupuestarios.reduce(
        (sum: number, item: any) => sum + item.monto,
        0
      ),
    };
  }, [grouped, selectedYear, data]);

  if (!data) {
    return <LoaderModal open />;
  }
  
  if (!metrics) {
    return null;
  }

  return (
    <>
      <div className="mb-4 w-45 bg-white p-2 rounded-md flex items-center justify-end gap-2">
      <Select
  value={selectedYear?.toString() ?? ""}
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

      <BudgetKPICards metrics={metrics} year={selectedYear!} />

      <br />

      {`Codificado ${formatCurrency(
        metrics.infoVales.totalCodificado +
          metrics.infoRequisiciones.totalCodificado +
          metrics.infoGastos.totalCodificado
      )}`}

      <br />

      {`Requisiciones: (Gestión de compras ${formatCurrency(
        metrics.infoRequisiciones.enProceso.monto
      )}, cantidad (${metrics.infoRequisiciones.enProceso.cantidad}))
       (Finalizadas ${formatCurrency(
         metrics.infoRequisiciones.finalizadas.monto
       )}, cantidad (${metrics.infoRequisiciones.finalizadas.cantidad}))`}

      <br />

      {`(Subgrupo 18 ${formatCurrency(
        metrics.infoGastos.sub18.monto
      )}) (Multianual ${formatCurrency(
        metrics.infoGastos.multianual.monto
      )}) (Convenio CIDEQ ${formatCurrency(
        metrics.infoGastos.convenios.monto
      )})`}

      <br />

      {`Vales: ${formatCurrency(metrics.infoVales.totalCodificado)}`}

      <h1>Reservado por compromisos {selectedYear}</h1>

      {`(Cajas chicas ${formatCurrency(
        metrics.infoGastos.cajasChicas.monto
      )}) (Servicios básicos ${formatCurrency(
        metrics.infoGastos.serviciosBasicos.monto
      )}) (Viáticos ${formatCurrency(
        metrics.infoViaticos.totalCodificado
      )})`}

      <LoaderModal open={loading} />
    </>
  );
};