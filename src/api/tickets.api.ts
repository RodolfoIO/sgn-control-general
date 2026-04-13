import type { TicketResponse } from "@/interfaces/ticket.response";

export const fetchTickets = async (): Promise<TicketResponse[]> => {
  const res = await fetch(import.meta.env.VITE_TICKETS_API);

  if (!res.ok) {
    throw new Error("Ticket request failed");
  }

  return res.json();
};