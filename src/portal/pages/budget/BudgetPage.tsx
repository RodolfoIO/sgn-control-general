import { LoaderModal } from "@/components/loader";

import { useMemo, useState } from "react";

import { BudgetKPICards } from "@/components/BudgetKPICards";

import { useBudgetDashboard } from "@/hooks/useBudgetDashboard";
import YearSelector from "./components/YearSelector";
import { Card } from "@/components/ui/card";
import { CustomChart } from "@/components/CustomChart";
import { formatCurrency } from "@/helpers/parseCurrency";
import NoPermission from "@/components/NoPermission";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";

export const BudgetPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("estado de cuenta", user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }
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

  const reqEstadosGenerales = Object.entries(
    data.requisiciones
      .filter((r) => r.anio === selectedYear)
      .reduce<Record<string, number>>((acc, req) => {
        acc[req.estadoGeneral] = (acc[req.estadoGeneral] ?? 0) + 1;
        return acc;
      }, {}),
  ).map(([estado, cantidad]) => ({
    estado,
    cantidad,
  }));
  

  const valEstadosGenerales = Object.entries(
    data.vales
      .filter((r) => r.anio === selectedYear)
      .reduce<Record<string, number>>((acc, req) => {
        acc[req.estado_general] = (acc[req.estado_general] ?? 0) + 1;
        return acc;
      }, {}),
  ).map(([estado, cantidad]) => ({
    estado,
    cantidad,
  }));

  const viatEstadosGenerales = Object.entries(
    data.viaticos
      .filter((r) => r.anio === selectedYear)
      .reduce<Record<string, number>>((acc, req) => {
        acc[req.estado_general] = (acc[req.estado_general] ?? 0) + 1;
        return acc;
      }, {}),
  ).map(([estado, cantidad]) => ({
    estado,
    cantidad,
  }));
  const gasEstadosGenerales = Object.entries(
    data.gastos
      .filter((g) => g.anio === selectedYear)
      .reduce<Record<string, number>>((acc, gas) => {
        if (gas.categoria === "Anulado") return acc;
        acc[gas.categoria] = (acc[gas.categoria] ?? 0) + gas.totalGasto;
        return acc;
      }, {}),
  ).map(([categoria, monto]) => ({
    categoria,
    monto,
  }));

  return (
    <>
      <YearSelector
        setYear={setSelectedYear}
        selectedYear={selectedYear!}
        years={years}
      />

      <BudgetKPICards data={data} selectedYear={selectedYear!} />
      <div className="grid grid-cols-2 gap-x-3">
        <Card className="p-4 mt-3">
          <h3 className="text-lg font-semibold mb-4">
            Estado de requisiciones{" "}
            {reqEstadosGenerales.reduce(
              (total, item) => total + item.cantidad,
              0,
            )}{" "}
          </h3>
          <div className="h-100">
            <CustomChart
              type="horizontalBar"
              data={reqEstadosGenerales}
              labelKey="estado"
              valueKey="cantidad"
            />
          </div>
        </Card>
        <Card className="p-4 mt-3">
          <h3 className="text-lg font-semibold mb-4">
            Estado de vales{" "}
            {valEstadosGenerales.reduce(
              (total, item) => total + item.cantidad,
              0,
            )}{" "}
          </h3>
          <div className="h-100">
            <CustomChart
              type="horizontalBar"
              data={valEstadosGenerales}
              labelKey="estado"
              valueKey="cantidad"
            />
          </div>
        </Card>
        <Card className="p-4 mt-3">
          <h3 className="text-lg font-semibold mb-4">
            Estado de viaticos{" "}
            {viatEstadosGenerales.reduce(
              (total, item) => total + item.cantidad,
              0,
            )}{" "}
          </h3>
          <div className="h-100">
            <CustomChart
              type="horizontalBar"
              data={viatEstadosGenerales}
              labelKey="estado"
              valueKey="cantidad"
            />
          </div>
        </Card>
        <Card className="p-4 mt-3">
          <h3 className="text-lg font-semibold mb-4">
            Estado de gastos{" "}
            {formatCurrency(
              gasEstadosGenerales.reduce(
                (total, item) => total + item.monto,
                0,
              ),
            )}{" "}
          </h3>
          <div className="h-100">
            <CustomChart
              type="horizontalBar"
              data={gasEstadosGenerales}
              labelKey="categoria"
              valueKey="monto"
              dataLabelConfig={{
                anchor: "end",
                align: "right",
              }}
              formatAsCurrency
            />
          </div>
        </Card>
      </div>

      <LoaderModal open={loading} />
    </>
  );
};
