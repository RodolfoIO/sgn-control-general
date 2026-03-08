
export interface RequisitionResponse {
    Accion:                     string;
    Año:                        number;
    No_Global:                  number;
    Correlativo:                null | string;
    Unidad:                     string;
    Solicitante:                string;
    Subgerente:                 string;
    Fecha_Requisicion:          Date;
    Justificacion:              string;
    Observaciones:              string;
    Historial_Compras:          string;
    fecha_ingreso_compras:      Date | null;
    no_orden_compra:            number | null;
    fecha_orden_compra:         Date | null;
    Estado_Pedido:              string;
    Descripcion_Bien_Servicio:  string;
    Total_Costo_Estimado:       string;
    Total_Costo_Real:           null | string;
    multianual:                 number;
    cantidad_pedido_multianual: number;
    costo_pedido_multianual:    number;
    total_pedido_multianual:    number;
    Tipo_Pedido:                string;
    cantidad:                   number;
    codigo_insumo:              number;
    codigo_presentacion:        number;
    Estatus:                    string | null;
    Proveedor:                  null | string;
    Total_Estimado_Por_Pedido:  string;
    Total_Real_Por_Pedido:      string;
}