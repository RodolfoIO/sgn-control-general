import type { Ticket } from "@/interfaces/ticket.interface";

export const filtrarPorAnio = (
  tickets: Ticket[],
  anio: number | "todos"
) => {
  if (anio === "todos") return tickets;

  return tickets.filter(
    t => t.fechaCreacion.getFullYear() === anio
  );
};

export const obtenerAniosDisponibles = (tickets: Ticket[]) => {
  return Array.from(
    new Set(tickets.map(t => t.fechaCreacion.getFullYear()))
  ).sort((a, b) => b - a);
};