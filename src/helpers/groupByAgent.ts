import type { Ticket } from "@/interfaces/ticket.interface";

export function groupedByAgent(tickets: Ticket[]) {
  const grouped = Object.values(
    tickets.reduce((acc, ticket) => {
      const agente = ticket.agente_asignado || "Sin asignar";

      if (!acc[agente]) {
        acc[agente] = {
          agente,
          cantidad: 0,
        };
      }

      acc[agente].cantidad += 1;
      return acc;
    }, {} as Record<string, { agente: string; cantidad: number }>)
  ).sort((a, b) => b.cantidad - a.cantidad); // 🔥 mayor a menor

  return grouped;
}