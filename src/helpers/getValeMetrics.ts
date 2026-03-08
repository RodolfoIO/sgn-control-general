import type { Vale } from "@/interfaces/vale.interface";
import { groupBy } from "./groupBy";

export function getValeMetrics(vales: Vale[]) {
  const grouped = groupBy(vales, (item) => item.estado_general);

  const getMetrics = (items: Vale[] = []) => ({
    cantidad: items.length,
    monto: items.reduce((sum, item) => sum + item.totalEstimado, 0),
  });
  const liquidado = getMetrics(grouped["Liquidado"]);
  const anulado = getMetrics(grouped["Anulado"]);
  const enEspera = getMetrics(grouped["En espera"]);
  return {
    cantidadTotal: vales.length,
    montoTotal: vales.reduce((sum, item) => sum + item.totalEstimado, 0),

    liquidado,
    anulado,
    enEspera,
    totalCodificado: liquidado.monto+ enEspera.monto,
  };
}
