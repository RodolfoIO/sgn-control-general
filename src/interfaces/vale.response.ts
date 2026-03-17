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