import type { Acceso } from "@/interfaces/buttonAccess.interface";

export const getAccessButtonsAction = async (): Promise<Acceso[]> => {
  try {
    const url = new URL(import.meta.env.VITE_ACCESOS_API);

    url.searchParams.append("action", "botones");
    
    const response = await fetch(url.toString());

    

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching buttons:", error);
    throw error;
  }
};
