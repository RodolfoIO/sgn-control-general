import type { BudgetInfoResponse } from "@/interfaces/budgetInfo.response";
import type { BudgetInfo } from "@/interfaces/budgetInfo.interface";

export function budgetParse(budgetInfo: BudgetInfoResponse): BudgetInfo {
  const {
    informacionPresupuestaria,
    requisiciones,
    vales,
    viaticos,
    gastos,
  } = budgetInfo;

  return {
    presupuestoAsignado:
      informacionPresupuestaria.presupuestoAsignado.map((item) => ({
        documento: item.documento,
        fecha: new Date(item.fecha),
        anio: item.año,
        presupuesto: parseFloat(
          item.presupuesto.replace(/[^0-9.-]+/g, "")
        ),
      })),

    trasladoFondos:
      informacionPresupuestaria.trasladoFondos.map((item) => ({
        traslado: item.traslado,
        fecha: new Date(item.fecha),
        anio: new Date(item.fecha).getFullYear(),
        monto: Number(item.monto),
        descripcion: item.descripcion,
      })),

    estadoRequisiciones:
      informacionPresupuestaria.estadoRequisiciones,

    categoriaGastos:
      informacionPresupuestaria.categoriaGastos,

    estadoVales:
      informacionPresupuestaria.estadoVales,

    estadoViaticos:
      informacionPresupuestaria.estadoViaticos,
      

    // nuevas APIs externas
    requisiciones: requisiciones.map((item) => ({
      anio: +item.Año,
      accion: item.Accion,
      noGlobal: +item.No_Global,
      correlativo: item.Correlativo ? `${item.Correlativo}-${item.Año}` : null,
      solicitante: item.Solicitante,
      aprobadoPor: item.Subgerente,
      estadoPedido: item.Estado_Pedido,
      totalEstimado: parseFloat(
        item.Total_Costo_Estimado.replace(/[^0-9.-]+/g, "")
      ),
      totalReal: item.Total_Costo_Real
        ? parseFloat(item.Total_Costo_Real.replace(/[^0-9.-]+/g, ""))
        : null,
      fechaRequisicion: new Date(item.Fecha_Requisicion),
      justificacion: item.Justificacion,
      historialCompras: item.Historial_Compras,
      observaciones: item.Observaciones,
      fechaIngresoACompras: item.fecha_ingreso_compras
        ? new Date(item.fecha_ingreso_compras)
        : null,
      descripcion: item.Descripcion_Bien_Servicio,
      multianual: item.multianual === 1,
      tipoPedido: item.Tipo_Pedido,
      cantidadItems: item.cantidad,
      codigoInsumo: item.codigo_insumo.toString(),
      codigoPresentacion: item.codigo_presentacion.toString(),
      estatusCompras: item.Estatus ?? null,
      ordenCompra: item.no_orden_compra
        ? item.no_orden_compra.toString()
        : null,
      proveedor: item.Proveedor,
    })),
    vales: vales.map((item) => ({
      accion: item.Accion,
      correlativo: `${item.no_solicitud}-${item.anio_solicitud}`,
      justificacion: item.justificacion,
      subgerente: item.Subgerente,
      descripcion: item.descripcion,
      anio: item.anio_solicitud,
      solicitante: item.Solicitante,
      estadoVale: item.Estado_Vale,
      costoEstimado: parseFloat(
        item.Costo_Estimado.replace(/[^0-9.-]+/g, "")
      ),
      costoReal: item.Costo_Real
        ? parseFloat(item.Costo_Real.replace(/[^0-9.-]+/g, ""))
        : null,
      fechaVale: new Date(item.fecha_vale),
    })),
    viaticos: viaticos.map((item) => ({
      anio: item.Año_Solicitud,
      unidad: item.Unidad,
      solicitante: item.Solicitante,
      estado: item.Estado,
      totalViaticos: +item.costo_viatico,
      fechaInicio: new Date(item.fecha_ini),
      fechaFin: new Date(item.fecha_fin),
    })),
    gastos: gastos.map((item) => ({
      anio: item.anio_solicitud,
      unidad: item.Unidad,
      descripcion: item.descripcion,
      totalGasto: parseFloat(
        item.Total_Gasto.replace(/[^0-9.-]+/g, "")
      ),
      estadoPedido: item.Estado_Pedido,
      fechaGasto: new Date(item.fecha_gasto),
    })),
  };
}