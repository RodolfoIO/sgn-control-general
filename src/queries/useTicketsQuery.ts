import { useQuery } from "@tanstack/react-query";
import { fetchTickets } from "@/api/tickets.api";
import { ticketDataParse } from "@/helpers/ticketDataParse";

export const useTicketsQuery = (
) => {
  return useQuery({
    queryKey: ["tickets"],
    queryFn: fetchTickets,
    select: (data) => ticketDataParse(data),
    staleTime: 1000 * 60 * 30,
  });
};