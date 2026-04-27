import type { Gasto } from "@/interfaces/gastos.interface";

export function getGastosMetrics(gastos: Gasto[]) {

  const getMetrics = (items: Gasto[] = []) => ({
    cantidad: items.length,
    monto: items.reduce((sum, item) => sum + item.totalGasto, 0),
  });
  const cajasChicas = getMetrics( gastos.filter ((item) => item.categoria === "Cajas chicas instalaciones"));
  const serviciosBasicos = getMetrics(gastos.filter ((item) => item.categoria === "Pago de servicios básicos"));
  const anulado = getMetrics(gastos.filter ((item) => item.categoria === "Anulado"));
  const sub18 = getMetrics(gastos.filter ((item) => item.categoria === "Subgrupo 18"));
  const multianual = getMetrics(gastos.filter ((item) => item.categoria === "Gasto multianual"));
  const convenios = getMetrics(gastos.filter ((item) => item.categoria === "Convenio CIDEQ"));
  return {
    cantidadTotal: gastos.length,
    montoTotal: gastos.reduce((sum, item) => sum + item.totalGasto, 0),
    cajasChicas,
    serviciosBasicos,
    anulado,
    sub18,
    multianual,
    convenios,
    totalCodificado: cajasChicas.monto + serviciosBasicos.monto + sub18.monto + multianual.monto + convenios.monto,
  };
}
