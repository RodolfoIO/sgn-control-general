import { supabase } from "@/supabase/client";
import { esModoSimulado } from "@/features/agents/chatSimulado";

export interface ValoracionInput {
  traceId: string;
  util: boolean;
  comentario?: string;
}

export class ValoracionError extends Error {
  readonly sinPermiso: boolean;

  constructor(sinPermiso: boolean) {
    super(
      sinPermiso
        ? "No puedes valorar esta respuesta."
        : "No se pudo guardar tu valoración. Intenta de nuevo.",
    );
    this.name = "ValoracionError";
    this.sinPermiso = sinPermiso;
  }
}

/**
 * Guarda la valoración de una respuesta con `public.agentes_valorar(p_trace_id, p_util,
 * p_comentario)`, que devuelve el id de la fila. En modo simulado no toca la base.
 */
export const valorarEjecucion = async ({ traceId, util, comentario }: ValoracionInput): Promise<number> => {
  if (esModoSimulado()) return 0;

  const texto = comentario?.trim();
  const { data, error } = await supabase.rpc("agentes_valorar", {
    p_trace_id: traceId,
    p_util: util,
    p_comentario: texto ? texto : null,
  });
  if (error) throw new ValoracionError(error.code === "42501");
  return Number(data);
};
