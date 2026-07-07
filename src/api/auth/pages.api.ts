import { supabase } from "@/supabase/client";

export const getPages = async () => {
    const { data, error } = await supabase
      .from("paginas")
      .select();
    if (error) throw error;
    return data as { id: string; nombre: string }[] | null;
  };