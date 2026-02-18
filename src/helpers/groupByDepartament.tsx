import type { Ticket } from "@/interfaces/ticket.interface";

export function groupByDepartament(tickets: Ticket[]) {
  const grouped = tickets.reduce(
    (acc, ticket) => {
      const depto = ticket.departamento_asignado || "Sin asignar";
      acc[depto] = (acc[depto] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  return Object.entries(grouped).map(([departamento, cantidad]) => ({
    departamento,
    cantidad,
  }));
}
