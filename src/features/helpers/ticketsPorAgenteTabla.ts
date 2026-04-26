// features/tickets/helpers/ticketsPorAgenteTabla.ts

import type { Ticket } from "@/interfaces/ticket.interface";
import { calcularDiasHabiles } from "./fechas";

export interface TicketTabla {
  id: string;
  asunto: string;
  organizacion: string;
  fechaCreacion: Date;
  diasHabiles: number;
}

export const ticketsAbiertosPorAgente = (tickets: Ticket[]) => {
  const resultado = tickets.reduce((acc, t) => {
    if (t.estado === "Cerrado") return acc;

    const agente = t.agente || "Sin asignar";

    if (!acc[agente]) acc[agente] = [];

    acc[agente].push({
      id: t.id,
      asunto: t.asunto,
      organizacion: t.organizacion,
      fechaCreacion: t.fechaCreacion,
      diasHabiles: calcularDiasHabiles(t.fechaCreacion),
    });

    return acc;
  }, {} as Record<string, TicketTabla[]>);

  // 🔥 ordenar cada grupo por días abiertos (descendente)
  Object.keys(resultado).forEach((agente) => {
    resultado[agente].sort(
      (a, b) => b.diasHabiles - a.diasHabiles
    );
  });

  return resultado;
};