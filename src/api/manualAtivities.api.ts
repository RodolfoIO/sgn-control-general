import type { ManualsActivitiesResponse } from "@/interfaces/manualActivities.interface";

export const fetchManualActivities = async (): Promise<ManualsActivitiesResponse> => {
    const googleUrl = new URL(import.meta.env.VITE_GOOGLE_MANUAL_ACTIVITIES_API);
  
    const res = await fetch(googleUrl);
  
    if (!res.ok) {
      throw new Error("Manual activities request failed");
    }
  
    return res.json();
  };