import type { Collaborator } from "@/interfaces/collaborator.interface";
import { supabase } from "@/supabase/client";

export const getEmployees = async (id?: string): Promise<Collaborator[]> => {
    if (id) {
        const { data, error } = await supabase
            .from("vw_colaboradores")
            .select("*")
            .eq("id", id)
            .single();

        if (error) {
            console.error(`Error fetching employee with id ${id} from Supabase:`, error);
            throw new Error("Error fetching employee");
        }

        return [data as Collaborator];
    }
    const { data, error } = await supabase
          .from("vw_colaboradores")
          .select("*")
          .order("nombres", { ascending: true });

    if (error) {
      console.error("Error fetching employees from Supabase:", error);
      throw new Error("Error fetching employees");
    }

    return data as Collaborator [];
  };