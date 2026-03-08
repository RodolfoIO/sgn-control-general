import type { Gasto } from "@/interfaces/gastos.interface";
import { groupBy } from "./groupBy";

export function getGastosMetrics(vales: Gasto[]) {
  const grouped = groupBy(vales, (item) => item.categoria);

  const getMetrics = (items: Gasto[] = []) => ({
    cantidad: items.length,
    monto: items.reduce((sum, item) => sum + item.totalGasto, 0),
  });
  const cajasChicas = getMetrics(grouped["Cajas chicas instalaciones"]);
  const serviciosBasicos = getMetrics(grouped["Pago de servicios básicos"]);
  const anulado = getMetrics(grouped["Anulado"]);
  const sub18 = getMetrics(grouped["Subgrupo 18"]);
  const multianual = getMetrics(grouped["Gasto multianual"]);
  const convenios = getMetrics(grouped["Convenio CIDEQ"]);
  return {
    cantidadTotal: vales.length,
    montoTotal: vales.reduce((sum, item) => sum + item.totalGasto, 0),
    cajasChicas,
    serviciosBasicos,
    anulado,
    sub18,
    multianual,
    convenios,
    totalCodificado: cajasChicas.monto + serviciosBasicos.monto + sub18.monto + multianual.monto + convenios.monto,
  };
}
