// features/tickets/helpers/ticketsPorAgenteTabla.ts

import type { Ticket } from "@/interfaces/ticket.interface";
import { calcularDiasHabiles } from "./fechas";

export interface TicketTabla {
  id: string;
  asunto: string;
  organizacion: string;
  fechaCreacion: Date;
  diasHabiles: number;
  subgerencia: string;
}

export interface GrupoAgente {
  agente: string;
  subgerencia: string;
  tickets: TicketTabla[];
}

export const ticketsAbiertosPorAgente = (
  tickets: Ticket[]
): GrupoAgente[] => {
  const agrupado = tickets.reduce((acc, t) => {
    if (t.estado === "Cerrado") return acc;

    // Regla especial
    const agente =
      t.departamento ===
        "Directores Regionales" &&
      t.equipo === "Administración - SGN"
        ? "Administración - SGN"
        : t.agente || "Sin asignar";

    if (!acc[agente]) acc[agente] = [];

    acc[agente].push({
      id: t.id,
      asunto: t.asunto,
      organizacion: t.organizacion,
      fechaCreacion: t.fechaCreacion,
      diasHabiles: calcularDiasHabiles(t.fechaCreacion),
      subgerencia: t.subgerencia,
    });

    return acc;
  }, {} as Record<string, TicketTabla[]>);

  // Convertir a array + ordenar tickets internos
  const grupos: GrupoAgente[] = Object.entries(agrupado).map(
    ([agente, tickets]) => {
      const ordenados = tickets.sort(
        (a, b) => b.diasHabiles - a.diasHabiles
      );

      return {
        agente,
        subgerencia: ordenados[0]?.subgerencia ?? "Sin asignar",
        tickets: ordenados,
      };
    }
  );

  // Ordenar grupos
  return grupos.sort((a, b) => {
    const esSGN = (s: string) =>
      s === "Subgerencia de Gestión Nacional";

    // Prioridad SGN
    if (esSGN(a.subgerencia) && !esSGN(b.subgerencia)) return -1;
    if (!esSGN(a.subgerencia) && esSGN(b.subgerencia)) return 1;

    // Luego por cantidad de tickets
    return b.tickets.length - a.tickets.length;
  });
};