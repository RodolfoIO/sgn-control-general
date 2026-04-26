// helpers/metricas.ts

import type { Ticket } from "@/interfaces/ticket.interface";
import { agruparPor } from "./agrupar";


export const obtenerMetricas = (tickets: Ticket[]) => {
  const total = tickets.length;

  const abiertos = tickets.filter(
    t => t.estado !== "Cerrado"
  ).length;

  const cerrados = tickets.filter(
    t => t.estado === "Cerrado"
  ).length;

  return { total, abiertos, cerrados };
};

export const ticketsPorTema = (tickets: Ticket[]) =>
  agruparPor(
    tickets,
    t => t.temaAyuda,
    t => t.estado !== "Cerrado"
  );

export const ticketsPorDepartamento = (tickets: Ticket[]) =>
  agruparPor(
    tickets,
    t => t.departamento,
    t => t.estado !== "Cerrado"
  );

export const ticketsPorAgente = (tickets: Ticket[]) =>
  agruparPor(
    tickets,
    t => t.agente,
    t => t.estado !== "Cerrado"
  );

export const ticketsPorSubgerencia = (tickets: Ticket[]) =>
  agruparPor(
    tickets,
    t => t.subgerencia,
    t => t.estado !== "Cerrado"
  );