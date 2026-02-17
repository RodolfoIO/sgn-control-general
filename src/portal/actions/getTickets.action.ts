import type { Ticket } from "@/interfaces/ticket.interface";

export const getTicketsAction = async (): Promise<Ticket[]> => {

    try {
        const url = new URL(import.meta.env.VITE_TICKETS_API);
        
        const response = await fetch(url.toString());
    
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
    
        return await response.json();
      } catch (error) {
        console.error("Error fetching tickets:", error);
        throw error;
      }

};