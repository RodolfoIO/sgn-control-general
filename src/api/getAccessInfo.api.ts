import type { Acceso } from "@/interfaces/buttonAccess.interface";
import { supabase } from "@/supabase/client";

export const fetchAccessInfo = async (): Promise<Acceso[]> => {
  try {
    const { data, error } = await supabase.from("accesos").select("*");
    if (error) {
      throw error;
    }
    return data;
  } catch (error) {
    console.error("Error fetching buttons:", error);
    throw error;
  }
};
