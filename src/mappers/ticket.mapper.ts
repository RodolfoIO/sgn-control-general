import { normalizarTexto } from "@/features/tickets/helpers/normalizacion";
import { obtenerSubgerencia } from "@/features/tickets/helpers/subgerencias";
import type { Ticket } from "@/interfaces/ticket.interface";
import type { TicketResponse } from "@/interfaces/ticket.response";

export const mapearTicket = (api: TicketResponse): Ticket => {
    const departamento = normalizarTexto(api.departamento);
  
    return {
      id: api.ticket_id,
  
      fechaCreacion: new Date(api.created),
      asunto: normalizarTexto(api.asunto).toLowerCase(),
  
      de: api.usuario,
      correo: api.correo_usuario,
  
      departamento,
      temaAyuda: normalizarTexto(api.tema_ayuda),
      equipo: api.equipo_asignado,
  
      subgerencia: obtenerSubgerencia(departamento),
  
      estado: api.estado === "Respondido" ? "Cerrado" : api.estado,
  
      fechaActualizacion: new Date(api.updated),
      fechaCierre: api.closed
        ? new Date(api.closed)
        : null,
  
      agente: normalizarTexto(api.agente_asignado),
      organizacion: normalizarTexto(api.organizacion),
    };
  };