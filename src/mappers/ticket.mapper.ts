import { normalizarTexto } from "@/features/tickets/helpers/normalizacion";
import { obtenerSubgerencia } from "@/features/tickets/helpers/subgerencias";
import type { Ticket } from "@/interfaces/ticket.interface";
import type { TicketResponse } from "@/interfaces/ticket.response";

function regionTema(temaAyuda: string): string {
  switch (temaAyuda) {
    case "Dirección Regional 1":
      return "Metropolitana";
    case "Dirección Regional 2":
      return "Central";
    case "Dirección Regional 3":
      return "Norte";
    case "Dirección Regional 4":
      return "Oriente";
    case "Dirección Regional 5":
      return "Occidente";
    case "Dirección Regional 6":
      return "Suroccidente";
    default:
      return "Desconocida";
  }
}

export const mapearTicket = (api: TicketResponse): Ticket => {
    const departamento = normalizarTexto(api.departamento);
    const getCuatrimestre = (fechaCreacion: Date): string => {
      const month = fechaCreacion.getMonth() + 1;
      if (month >= 1 && month <= 4) {
        return "Primer cuatrimestre";
      }
      if (month >= 5 && month <= 8) {
        return "Segundo cuatrimestre";
      }
      return "Tercer cuatrimestre";
    };
    return {
      id: api.ticket_id,
      anio: new Date(api.created).getFullYear(),
      fechaCreacion: new Date(api.created),
      asunto: normalizarTexto(api.asunto).toLowerCase(),
      cuatrimestre: api.created ? getCuatrimestre(new Date(api.created)) : "Desconocido",
  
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
      region: regionTema(normalizarTexto(api.tema_ayuda)),
    };
  };