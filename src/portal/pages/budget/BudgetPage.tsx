import { LoaderModal } from "@/components/loader";

import { useMemo, useState } from "react";

import { BudgetKPICards } from "@/components/BudgetKPICards";

import { useBudgetDashboard } from "@/hooks/useBudgetDashboard";
import YearSelector from "./components/YearSelector";

export const BudgetPage = () => {
  const { data, loading } = useBudgetDashboard();

  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );

  const years = useMemo(() => {
    if (!data) return [];

    const years = new Set<number>();
    [
      ...data.presupuestoAsignado,
      ...data.trasladoFondos,
      ...data.requisiciones,
      ...data.vales,
      ...data.viaticos,
      ...data.gastos,
    ].forEach((item) => {
      if (item.anio) {
        years.add(item.anio);
      }
    });

    return [...years].sort((a, b) => b - a);
  }, [data]);

  if (!data) {
    return <LoaderModal open />;
  }

  return (
    <>
      <YearSelector
        setYear={setSelectedYear}
        selectedYear={selectedYear!}
        years={years}
      />

      <BudgetKPICards data={data} selectedYear={selectedYear!} />

      <LoaderModal open={loading} />
    </>
  );
};
