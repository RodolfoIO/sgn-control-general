type EstadoActual = "Abierto" | "Cerrado" | "Respondido";

type Tiene = "No" | "Sí";

export interface TicketResponse {
  ticket_id: string;
  ticket_number: string;
  asunto: string;
  created: Date;
  updated: Date;
  closed: Date | null;
  lastupdate: Date;
  usuario: string;
  correo_usuario: string;
  organizacion: string;
  departamento: string;
  tema_ayuda: string;
  estado: EstadoActual;
  sla: null;
  agente_asignado: null | string;
  equipo_asignado: string | null;
  thread_entries: number;
  respuestas_agente: number;
  tiene_respuesta_agente: Tiene;
  attachment_count: number;
  task_count: number;
  tickets_vinculados: number;
  tiene_tickets_vinculados: Tiene;
  reopen_count: number;
}
