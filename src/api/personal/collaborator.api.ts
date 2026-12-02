import type {
  Collaborator,
  Contacto,
} from "@/interfaces/personal/collaborator.interface";
import type { ColaboradorPlaza } from "@/interfaces/personal/jobPositionEmpoyee";
import { supabase } from "@/supabase/client";

interface ActiveCollaboratorPosition {
  id: string;
  plaza_id: string;
}

interface ActivePlaza {
  id: string;
  es_regional: boolean;
  es_activo: boolean;
}

const addRegionalFlag = async (
  collaborators: Collaborator[],
): Promise<Collaborator[]> => {
  const collaboratorsWithoutFlag = collaborators.filter(
    (collaborator) => typeof collaborator.es_regional !== "boolean",
  );

  if (collaboratorsWithoutFlag.length === 0) return collaborators;

  const { data: positions, error: positionsError } = await supabase
    .schema("rrhh")
    .from("colaborador_plaza")
    .select("id, plaza_id")
    .is("fecha_fin", null);

  if (positionsError) {
    console.error(
      "Error fetching collaborator active positions:",
      positionsError,
    );
    throw new Error("Error fetching collaborator regional flags");
  }

  const activePositions = positions as ActiveCollaboratorPosition[];
  if (activePositions.length === 0) {
    return collaborators.map((collaborator) => ({
      ...collaborator,
      es_regional: collaborator.es_regional ?? false,
    }));
  }

  const plazaIds = activePositions.map(
    (position) => position.plaza_id,
  );
  const { data: plazas, error: plazasError } = await supabase
    .schema("rrhh")
    .from("plazas")
    .select("id, es_regional, es_activo")
    .in("id", plazaIds)
    .eq("es_activo", true);

  if (plazasError) {
    console.error("Error fetching collaborator active plazas:", plazasError);
    throw new Error("Error fetching collaborator regional flags");
  }

  const activeRegionalByPlazaId = new Map(
    (plazas as ActivePlaza[]).map((plaza) => [plaza.id, plaza.es_regional]),
  );
  const regionalByPositionId = new Map(
    activePositions.map((position) => [
      position.id,
      activeRegionalByPlazaId.get(position.plaza_id) ?? false,
    ]),
  );

  return collaborators.map((collaborator) => ({
    ...collaborator,
    es_regional:
      collaborator.es_regional ??
      regionalByPositionId.get(collaborator.colaborador_plaza_id) ??
      false,
  }));
};

export const getCollaborators = async (
  id?: string,
): Promise<Collaborator[]> => {
  if (id) {
    const { data, error } = await supabase
      .from("vw_colaboradores")
      .select("*")
      .eq("id", id)
      .single();

        if (error) {
            console.error(`Error fetching collaborator with id ${id} from Supabase:`, error);
            throw new Error("Error fetching collaborator");
        }

    const [collaborator] = await addRegionalFlag([data as Collaborator]);
    return collaborator ? [collaborator] : [];
  }
  const { data, error } = await supabase
    .from("vw_colaboradores")
    .select("*")
    .order("nombres", { ascending: true });

    if (error) {
      console.error("Error fetching collaborators from Supabase:", error);
      throw new Error("Error fetching collaborators");
    }

  return addRegionalFlag(data as Collaborator[]);
};

export const updatePersonalInformation = async (
  payload: Partial<Collaborator>,
  id: string,
): Promise<Collaborator[]> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .from("colaboradores")
    .update(payload)
    .eq("id", id)
    .select();

  if (error) console.error("Error al actualizar colaborador", error);

  return data as Collaborator[];
};

export const updateContactInformation = async (
  payload: Partial<Contacto>,
  id: string,
): Promise<Contacto> => {
  let data;
  let error;

  if (payload.id) {
    ({ data, error } = await supabase
      .schema("rrhh")
      .from("contacto")
      .update(payload)
      .eq("id",payload.id)
      .select()
      .single());
  } else {
    ({ data, error } = await supabase
      .schema("rrhh")
      .from("contacto")
      .insert({ ...payload, colaborador_id: id })
      .select()
      .single());
  }

  if (error) {
    console.error("Error al actualizar contacto colaborador", error);
    throw error;
  }

  return data as Contacto;
};

export const createCollaborator = async (
  payload: Partial<Collaborator>,
): Promise<Collaborator[]> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .from("colaboradores")
    .insert(payload)
    .select();

  if (error) console.error("Error al crear colaborador", error);

  return data as Collaborator[];
};

export const deactivateCollaborator = async (
  colaborador_id: string,
  payload: Partial<ColaboradorPlaza>,
): Promise<void> => {
  const { error } = await supabase
    .schema("rrhh")
    .rpc("registrar_baja_colaborador", {
      p_colaborador_id: colaborador_id,
      p_fecha_baja: payload.fecha_fin,
      p_motivo: payload.motivo_retiro,
    });

  if (error) {
    console.error("Error al dar de baja al colaborador", error);
    throw error;
  }
};

export const reactivateCollaborator = async (
  colaborador_id: string,
  motivo: string,
): Promise<void> => {
  const { error } = await supabase
    .schema("rrhh")
    .rpc("reactivar_colaborador", {
      p_colaborador_id: colaborador_id,
      p_motivo: motivo,
    });

  if (error) {
    console.error("Error al reactivar al colaborador", error);
    throw error;
  }
};

export const finalizeCollaboratorPosition = async (
  colaborador_plaza_id: string,
  payload: Pick<ColaboradorPlaza, "fecha_fin" | "motivo_retiro">,
): Promise<ColaboradorPlaza> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .rpc("finalizar_plaza_colaborador", {
      p_colaborador_plaza_id: colaborador_plaza_id,
      p_fecha_fin: payload.fecha_fin,
      p_motivo: payload.motivo_retiro,
    })
    .single();

  if (error) {
    console.error("Error al finalizar la plaza del colaborador", error);
    throw error;
  }

  return data as ColaboradorPlaza;
};

export const cancelScheduledCollaboratorPosition = async (
  colaborador_plaza_id: string,
  motivo: string,
): Promise<ColaboradorPlaza> => {
  const { data, error } = await supabase
    .schema("rrhh")
    .rpc("cancelar_plaza_programada", {
      p_colaborador_plaza_id: colaborador_plaza_id,
      p_motivo: motivo,
    })
    .single();

  if (error) {
    console.error("Error al cancelar la plaza programada", error);
    throw error;
  }

  return data as ColaboradorPlaza;
};

export const cancelScheduledCollaboratorTermination = async (
  colaborador_id: string,
  motivo: string,
): Promise<void> => {
  const { error } = await supabase
    .schema("rrhh")
    .rpc("cancelar_baja_programada", {
      p_colaborador_id: colaborador_id,
      p_motivo: motivo,
    });

  if (error) {
    console.error("Error al cancelar la baja programada", error);
    throw error;
  }
};
