
export interface TicketResponse {
    "Número de Ticket":           string;
    "Fecha de creación":          Date;
    Asunto:                       string;
    De:                           string;
    "De correo electrónico":      string;
    Prioridad:                    string;
    Departamento:                 string;
    "Temas de ayuda":             string;
    Fuente:                       string;
    "Estado actual":              EstadoActual;
    "Última actualización":       Date;
    "Fecha de expiración de SLA": null;
    "Plan de SLA":                null;
    "Fecha de Vencimiento":       null;
    "Fecha de cierre":            Date | null;
    Atrasado:                     Atrasado;
    Unido:                        Atrasado;
    Enlazado:                     Atrasado;
    Respondió:                    Atrasado;
    "Agente asignado":            string;
    "Equipo asignado":            string | null;
    "Cuenta de hilos":            number;
    "Reabrir contador":           number;
    "Recuento de datos adjuntos": number;
    "Recuento de tarea":          number;
    Organización:                 string;
}

type Atrasado =
    "No" |
    "Sí";


type EstadoActual =
    "Abierto" |
    "Cerrado" |
    "Respondido";