import type { Viatico } from "@/interfaces/viatico.interface";

export function getViaticosMetrics(viaticos: Viatico[]) {

  const getMetrics = (items: Viatico[] = []) => ({
    cantidad: items.length,
    monto: items.reduce((sum, item) => sum + item.costoViaticos, 0),
  });
  const liquidado = getMetrics(viaticos.filter((item) => item.estado_general === "Liquidado"));
  const anulado = getMetrics(viaticos.filter((item) => item.estado_general === "Anulado"));
  const enProceso = getMetrics(viaticos.filter((item) => item.estado_general === "En proceso"));
  return {
    cantidadTotal: viaticos.length,
    montoTotal: viaticos.reduce((sum, item) => sum + item.costoViaticos, 0),

    liquidado,
    anulado,
    enProceso,
    totalCodificado: liquidado.monto+enProceso.monto,
  };
}
