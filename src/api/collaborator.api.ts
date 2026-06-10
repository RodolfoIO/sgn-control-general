import type { Collaborator } from "@/interfaces/collaborator.interface";
import { supabase } from "@/supabase/client";

export const getCollaborators = async (id?: string): Promise<Collaborator[]> => {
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

  export const updatePersonalInformation = async (payload: Collaborator, id: string): Promise<Collaborator[]> => {
    const { data, error } = await supabase
        .schema("rrhh")
        .from("colaboradores")
        .update({
            nombres: payload.nombres,
            apellidos: payload.apellidos,
            fecha_nacimiento: payload.fecha_inicio,
            es_femenino: payload.es_femenino,
            lugar_nacimiento: payload.lugar_nacimiento,
            dpi: payload.dpi,
            nit: payload.nit,
            estado_civil: payload.estado_civil
        })
        .eq("id",id)
        .select();
    
        if (error) console.error("Error al actualizar colaborador",error)
    
    return data as Collaborator[];
  }