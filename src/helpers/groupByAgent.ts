import type { Ticket } from "@/interfaces/ticket.interface";

export function groupByAgent(tickets: Ticket[]) {
  const grouped = Object.values(
    tickets.reduce((acc, ticket) => {
      let agente = ticket.agente_asignado || "Sin asignar";
      if (ticket.departamento_asignado === "Directores Regionales" && ticket.equipo_asignado === "Administración - SGN") {
        agente = "Administración - SGN";
      }

      if (!acc[agente]) {
        acc[agente] = {
          agente,
          cantidad: 0,
          tickets: [],
        };
      }

      acc[agente].cantidad += 1;

      acc[agente].tickets.push({
        ticket_numero: ticket.ticket_numero,
        descripcion: ticket.asunto,
        fecha_creacion: ticket.fecha_creacion,
        dias_abiertos: ticket.tiempo_abierto,
        instalacion_deportiva: ticket.instalacion_deportiva,
      });

      return acc;
    }, {} as Record<
      string,
      {
        agente: string;
        cantidad: number;
        tickets: {
          ticket_numero: string;
          descripcion: string;
          fecha_creacion: Date;
          dias_abiertos: number;
          instalacion_deportiva: string;
        }[];
      }
    >)
  ).sort((a, b) => b.cantidad - a.cantidad);

  return grouped;
}