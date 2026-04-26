import { useQuery } from "@tanstack/react-query";
import { fetchTickets } from "@/api/tickets.api";
import { mapearTicket } from "@/mappers/ticket.mapper";

export const useTicketsQuery = (
) => {
  return useQuery({
    queryKey: ["tickets"],
    queryFn: fetchTickets,
    select: (data) => data.map(mapearTicket),
    staleTime: 1000 * 60 * 30,
  });
};