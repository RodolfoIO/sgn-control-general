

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
