import type { GastosResponse } from "@/interfaces/gasto.response";
import type { Gasto } from "@/interfaces/gastos.interface";
import { parseCurrency } from "./parseCurrency";
import type { CategoriaGasto } from "@/interfaces/budgetInfo.interface";

export function gastosParse(gastosInfo: GastosResponse[], categorias: CategoriaGasto[]): Gasto[] {
    const parsedInfo = gastosInfo.map((item) => ({
        accion: item.accion_texto_completo,
        correlativo: `${item.No_Solicitud}-${item.anio_solicitud}`,
        anio: item.anio_solicitud,
        descripcion: item.descripcion,
        cantidad: item.Cantidad_total,
        costoUnitario: item.Costo_Unitario_Gasto,
        totalGasto: parseCurrency(item.Total_Gasto),
        estadoPedido: item.Estado_Pedido,
        fechaGasto: new Date(item.fecha_gasto),
        categoria: categorias.find( gasto => gasto.numero_gasto === `${item.No_Solicitud}-${item.anio_solicitud}`)?.tipo_gasto || "Sin categoría",
      }))
    return parsedInfo;
}

