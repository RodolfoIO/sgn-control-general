export interface Ticket {
    ticket_numero:         string;
    fecha_creacion:        Date;
    asunto:                string;
    nombre_creador:        string;
    correo_creador:        string;
    prioridad:             string;
    departamento_asignado: string;
    region:                string;
    estado:                string;
    actualizado:           Date;
    fecha_cierre:          Date | null;
    con_respuesta:         string;
    agente_asignado:       string;
    equipo_asignado:       string | null;
    cantidad_respuestas:   number;
    numero_reaperturas:    number;
    numero_adjuntos:       number;
    instalacion_deportiva: string;
    tiempo_abierto:        number;
    anio:                  number;
    mes:                   string;
    subgerencia:           string;
}