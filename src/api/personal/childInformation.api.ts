import type { HijosColaborador } from "@/interfaces/personal/collaborator.interface";
import { supabase } from "@/supabase/client";

export const createChild = async (
    payload: Partial<HijosColaborador>,
    colaborador_id: string,
  ): Promise<HijosColaborador> => {
    const {id, ...rest} = payload;
    const { data, error } = await supabase
      .schema("rrhh")
      .from("hijos_colaborador")
      .insert({
        ...rest,
        colaborador_id,
      })
      .select()
      .single();
  
    if (error) {
      console.error("Error al crear informacion del hijo", error);
      throw error;
    }
  
    return data as HijosColaborador;
  };