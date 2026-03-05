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
import { budgetParse } from "@/helpers/budgetParse";
import type { BudgetInfo } from "@/interfaces/budgetInfo.interface";
import { getRequisiciones } from "@/portal/actions/getRequisiciones.action";
import { getVales } from "@/portal/actions/getVales.action";

export const defaultBudgetInfo: BudgetInfo = {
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
};

export const BudgetPage = () => {
  const [data, setData] = useState<BudgetInfo>(defaultBudgetInfo);
  const [loading, setLoading] = useState(true);
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);


useEffect(() => {
  const loadData = async () => {
    try {
      const budgetInfo = await getBudgetAction();
      const parsedBudget = budgetParse(budgetInfo);

      const reqRes = await getRequisiciones();
      const valRes = await getVales();

      setData({
        ...parsedBudget,
        requisiciones: reqRes,
        vales: valRes,
      });
    } finally {
      setLoading(false);
    }
  };

  loadData();
}, []);

  const years = useMemo(() => {
    if (!data) return [];
  
    return Array.from(
      new Set(data.presupuestoAsignado.map(item => item.anio))
    ).sort((a, b) => b - a);
  }, [data]);

  function groupByYear(data: BudgetInfo): Record<number, BudgetInfo> {
    const grouped: Record<number, BudgetInfo> = {};
  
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
        presupuestoAsignado: data.presupuestoAsignado.filter((i) => i.anio === year),
        trasladoFondos: data.trasladoFondos.filter((i) => i.anio === year),
        estadoRequisiciones: data.estadoRequisiciones, // no tiene año
        categoriaGastos: data.categoriaGastos, // no tiene año
        estadoVales: data.estadoVales, // no tiene año
        estadoViaticos: data.estadoViaticos, // no tiene año
  
        requisiciones: data.requisiciones.filter((i) => i.anio === year),
        vales: data.vales.filter((i) => i.anio === year),
        viaticos: data.viaticos.filter((i) => i.anio === year),
        gastos: data.gastos.filter((i) => i.anio === year),
      };
    });
  
    return grouped;
  }

  const grouped = groupByYear(data);
  const metrics = useMemo(() => {
    const filteredData = grouped[selectedYear] ?? defaultBudgetInfo;
  
    return {
      totalPresupuesto: filteredData.presupuestoAsignado.reduce(
        (sum, item) => sum + item.presupuesto,
        0
      ),
      totalTraslado: filteredData.trasladoFondos.reduce(
        (sum, item) => sum + item.monto,
        0
      ),
      totalRequisiciones: filteredData.requisiciones.length,
      totalVales: filteredData.vales.length,
      totalViaticos: filteredData.viaticos.length,
    };
  }, [data, selectedYear]);
console.log(grouped)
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
      {/* <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <BarChart data={barChartData} />
        <DonutChart data={groupedData} />
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <RadarChart data={groupedByRegion} />
        <HorizontalBarChart data={groupedDataByAgent} />
      </div> */}
      <br />
      {`Requisiciones (${grouped[selectedYear]?.requisiciones.length ?? 0})`}
      <hr />
      {`Vales (${grouped[selectedYear]?.vales.length ?? 0})`}
      <hr />
      {`Viáticos (${grouped[selectedYear]?.viaticos.length ?? 0})`}
      <hr />
      {`Gastos (${grouped[selectedYear]?.gastos.length ?? 0})`}
      <hr />
      <LoaderModal open={loading} />
    </>
  );
};
