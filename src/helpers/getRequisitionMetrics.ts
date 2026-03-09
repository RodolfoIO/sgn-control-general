import type { Requisition } from "@/interfaces/requisition.interface";
import { groupBy } from "@/helpers/groupBy";

export function getRequisitionMetrics(requisiciones: Requisition[]) {
  const grouped = groupBy(requisiciones, (item) => item.estadoGeneral);

  const getMetrics = (items: Requisition[] = []) => ({
    cantidad: items.length,
    monto: items.reduce(
      (sum, item) => sum + (item.totalReal ?? item.totalEstimado),
      0
    ),
  });

  const rechazadas = getMetrics(grouped["Rechazada/Anulada"]);
  const enProceso = getMetrics(grouped["En proceso"]);
  const enAprobacion = getMetrics(grouped["Aprobación"]);
  const finalizadas = getMetrics(grouped["Finalizada"]);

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