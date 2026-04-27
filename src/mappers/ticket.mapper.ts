import { normalizarTexto } from "@/features/tickets/helpers/normalizacion";
import { obtenerSubgerencia } from "@/features/tickets/helpers/subgerencias";
import type { Ticket } from "@/interfaces/ticket.interface";
import type { TicketResponse } from "@/interfaces/ticket.response";

export const mapearTicket = (api: TicketResponse): Ticket => {
    const departamento = normalizarTexto(api.Departamento);
  
    return {
      id: api["Número de Ticket"],
  
      fechaCreacion: new Date(api["Fecha de creación"]),
      asunto: normalizarTexto(api.Asunto).toLowerCase(),
  
      de: api.De,
      correo: api["De correo electrónico"],
      prioridad: api.Prioridad,
  
      departamento,
      temaAyuda: normalizarTexto(api["Temas de ayuda"]),
      equipo: api["Equipo asignado"],
  
      subgerencia: obtenerSubgerencia(departamento),
  
      fuente: api.Fuente,
      estado: api["Estado actual"] === "Respondido" ? "Cerrado" : api["Estado actual"],
  
      fechaActualizacion: new Date(api["Última actualización"]),
      fechaCierre: api["Fecha de cierre"]
        ? new Date(api["Fecha de cierre"])
        : null,
  
      agente: normalizarTexto(api["Agente asignado"]),
      organizacion: normalizarTexto(api.Organización),
    };
  };