import type { Vale } from "@/interfaces/vale.interface";

export function getValeMetrics(vales: Vale[]) {

  const getMetrics = (items: Vale[] = []) => ({
    cantidad: items.length,
    monto: items.reduce((sum, item) => sum + item.totalEstimado, 0),
  });
  const liquidado = getMetrics( vales.filter((item) => item.estado_general === "Liquidado"));
  const anulado = getMetrics(vales.filter((item) => item.estado_general === "Anulado"));
  const enEspera = getMetrics(vales.filter((item) => item.estado_general === "En espera"));
  return {
    cantidadTotal: vales.length,
    montoTotal: vales.reduce((sum, item) => sum + item.totalEstimado, 0),

    liquidado,
    anulado,
    enEspera,
    totalCodificado: liquidado.monto+ enEspera.monto,
  };
}
