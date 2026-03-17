import { groupBy } from "./groupBy";
import type { Viatico } from "@/interfaces/viatico.interface";

export function getViaticosMetrics(viaticos: Viatico[]) {
  const grouped = groupBy(viaticos, (item) => item.estado_general);

  const getMetrics = (items: Viatico[] = []) => ({
    cantidad: items.length,
    monto: items.reduce((sum, item) => sum + item.costoViaticos, 0),
  });
  const liquidado = getMetrics(grouped["Liquidado"]);
  const anulado = getMetrics(grouped["Anulado"]);
  const enProceso = getMetrics(grouped["En proceso"]);
  return {
    cantidadTotal: viaticos.length,
    montoTotal: viaticos.reduce((sum, item) => sum + item.costoViaticos, 0),

    liquidado,
    anulado,
    enProceso,
    totalCodificado: liquidado.monto+enProceso.monto,
  };
}
