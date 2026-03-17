import type { Facility } from "@/interfaces/facilities.response";

export const getFacilitiesAction = async (): Promise<Facility[]> => {
  try {
    const url = new URL(import.meta.env.VITE_GOOGLE_API);

    url.searchParams.append("info", "instalaciones");
    
    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching facilities:", error);
    throw error;
  }
};
