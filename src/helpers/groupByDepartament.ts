import type { Ticket } from "@/interfaces/ticket.interface";

export function groupByDepartament(tickets: Ticket[]) {
  const grouped = tickets.reduce(
    (acc, ticket) => {
      let depto = ticket.departamento_asignado || "Sin asignar";

      // ✅ Regla personalizada
      if (
        ticket.departamento_asignado === "Directores Regionales" &&
        ticket.equipo_asignado === "Administración - SGN"
      ) {
        depto = "Administración - SGN";
      }

      acc[depto] = (acc[depto] || 0) + 1;

      return acc;
    },
    {} as Record<string, number>
  );

  return Object.entries(grouped).map(([departamento, cantidad]) => ({
    departamento,
    cantidad,
  }));
}