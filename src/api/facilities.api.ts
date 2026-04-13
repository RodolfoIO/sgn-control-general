import type { Facility } from "@/interfaces/facilities.response";

export const fetchFacilities = async (): Promise<Facility[]> => {
    const googleUrl = new URL(import.meta.env.VITE_GOOGLE_API);
    googleUrl.searchParams.append("info", "instalaciones");
  
    const res = await fetch(googleUrl);
  
    if (!res.ok) {
      throw new Error("Error fetching facilities");
    }
  
    return res.json();
  };