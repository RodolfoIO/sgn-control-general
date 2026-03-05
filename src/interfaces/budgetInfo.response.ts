export interface BudgetInfoResponse {
    informacionPresupuestaria: BudgetGoogleResponse;
    requisiciones:            RequisitionResponse[];
    vales:                    ValesResponse[];
    viaticos:                 ViaticosResponse[];
    gastos:                   GastosResponse[];
}

export interface BudgetGoogleResponse {
    presupuestoAsignado: PresupuestoAsignado[];
    trasladoFondos:      TrasladoFondo[];
    estadoRequisiciones: EstadoRequisiciones[];
    categoriaGastos:     CategoriaGasto[];
    estadoVales:         EstadoVale[];
    estadoViaticos:      EstadoViatico[];
}

export interface CategoriaGasto {
    numero_gasto: string;
    tipo_gasto:   string;
}


export interface EstadoRequisiciones {
    estado_pedido:  string;
    estado_general: string;
}

export interface EstadoVale {
    estado_vale:      string;
    estado_general: string;
}

export interface EstadoViatico {
    estado_viatico: string;
    estado_general: string;
}

export interface PresupuestoAsignado {
    año:         number;
    presupuesto: string;
    documento:   string;
    fecha:       Date;
}

export interface TrasladoFondo {
    traslado:    string;
    fecha:       Date;
    monto:       number;
    descripcion: string;
}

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

export interface ValesResponse {
    Accion:              string;
    anio_solicitud:      number;
    no_solicitud:        number;
    fecha_vale:          Date;
    Unidad:              string;
    justificacion:       string;
    Solicitante:         string;
    Subgerente:          string;
    Tipo_Pedido:         string;
    Estado_Vale:         string;
    descripcion:         string;
    Costo_Estimado:      string;
    Costo_Real:          null | string;
    cantidad:            number;
    codigo_insumo:       number | null;
    codigo_presentacion: number | null;
}

export interface ViaticosResponse {
    Accion:           string;
    Año_Solicitud:    number;
    Unidad:           string;
    fecha_ing:        Date;
    No_Global:        number;
    no_solicitud:     number;
    Solicitante:      null | string;
    Jefe_Director:    string;
    Subgerente:       string;
    sueldo_base:      number;
    Correo:           string;
    telefono:         string;
    nit:              string;
    justificacion:    string;
    destino:          string;
    fecha_ini:        Date;
    fecha_fin:        Date;
    hora_ini:         number;
    hora_fin:         number;
    utiliza_vehiculo: number;
    Kilometraje:      number;
    Pasajes:          number;
    cuota_diaria:     number;
    Estado:           string;
    costo_estimado:   number;
    costo_viatico:    number;
    usuario_ing:      string;
    Total_viaticos:   number;
}

export interface GastosResponse {
    accion_texto_completo: string;
    anio_solicitud:        number;
    Unidad:                string;
    fecha_gasto:           Date;
    No_Solicitud:          string;
    descripcion:           string;
    Solicitante:           string;
    Cantidad_total:        number;
    Cantidad_Pagada:       number;
    Costo_Unitario_Gasto:  number;
    Total_Gasto:           string;
    Total_Costo_Estimado:  string;
    Total_Costo_Real:      null;
    Estado_Pedido:         string;
    Tipo_Pedido:           string;
    Subproducto:           string;
}
