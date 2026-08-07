import type { MejorasRespose } from "@/interfaces/mejoras.response";

export const getMejorasActivities = async (): Promise<MejorasRespose> => {
    const googleUrl = new URL(import.meta.env.VITE_GOOGLE_MEJORAS_API);
  
    const res = await fetch(googleUrl);
    
    if (!res.ok) {
      throw new Error("Mejoras activities request failed");
    }
    return res.json();
  };