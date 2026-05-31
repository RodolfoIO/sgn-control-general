import type { Employee } from "@/interfaces/employee.interface";
import { supabase } from "@/supabase/client";

export const getEmployees = async (): Promise<Employee[]> => {
    const { data, error } = await supabase
          .from("vw_colaboradores")
          .select("*")
          .order("nombres", { ascending: true });

    if (error) {
      console.error("Error fetching employees from Supabase:", error);
      throw new Error("Error fetching employees");
    }

    return data as Employee[];
  };