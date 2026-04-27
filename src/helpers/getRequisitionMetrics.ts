import type { Requisition } from "@/interfaces/requisition.interface";

export function getRequisitionMetrics(requisiciones: Requisition[]) {

  const getMetrics = (items: Requisition[] = []) => ({
    cantidad: items.length,
    monto: items.reduce(
      (sum, item) => sum + (item.totalReal ?? item.totalEstimado),
      0
    ),
  });

  const rechazadas = getMetrics( requisiciones.filter((item) => item.estadoGeneral === "Rechazada/Anulada"));
  const enProceso = getMetrics(requisiciones.filter((item) => item.estadoGeneral === "En proceso"));
  const enAprobacion = getMetrics(requisiciones.filter((item) => item.estadoGeneral === "Aprobación"));
  const finalizadas = getMetrics(requisiciones.filter((item) => item.estadoGeneral === "Finalizada"));

  return {
    cantidadTotal: requisiciones.length,
    montoTotal: requisiciones.reduce(
      (sum, item) => sum + (item.totalReal ?? item.totalEstimado),
      0
    ),

    rechazadas,
    enProceso,
    enAprobacion,
    finalizadas,

    totalCodificado: enProceso.monto + finalizadas.monto,
  };
}