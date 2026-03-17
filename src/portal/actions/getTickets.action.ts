import type { TicketResponse } from "@/interfaces/ticket.response";

export const getTicketsAction = async (): Promise<TicketResponse[]> => {

    try {
        const url = new URL(import.meta.env.VITE_TICKETS_API);
        
        let response = await fetch(url.toString());
    
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
    
        return await response.json();
      } catch (error) {
        console.error("Error fetching tickets:", error);
        throw error;
      }

};