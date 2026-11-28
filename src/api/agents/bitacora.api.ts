import type { DetalleBitacora, FiltrosBitacora, ListadoBitacora } from "@/interfaces/agents/bitacora.interface";
import type { BitacoraListadoResponse, BitacoraPasoResponse } from "@/interfaces/agents/bitacora.response";
import { mapDetalle, mapListado } from "@/mappers/agents/bitacora.mapper";
import { supabase } from "@/supabase/client";

export const CONSULTAS_POR_PAGINA = 20;

export class BitacoraError extends Error {
  readonly sinPermiso: boolean;

  constructor(sinPermiso: boolean) {
    super(
      sinPermiso
        ? "Solo administración puede consultar la bitácora."
        : "No se pudo cargar la bitácora. Intenta de nuevo.",
    );
    this.name = "BitacoraError";
    this.sinPermiso = sinPermiso;
  }
}

/** Medianoche local de `AAAA-MM-DD`, desplazada `dias`, en ISO. */
const instante = (fecha: string, dias = 0): string | null => {
  if (!fecha) return null;
  const local = new Date(`${fecha}T00:00:00`);
  local.setDate(local.getDate() + dias);
  return local.toISOString();
};

export const getBitacora = async (filtros: FiltrosBitacora, pagina: number): Promise<ListadoBitacora> => {
  const { data, error } = await supabase.rpc("agentes_bitacora_consultas", {
    p_desde: instante(filtros.desde),
    p_hasta: instante(filtros.hasta, 1),
    p_estado: filtros.estado || null,
    p_texto: filtros.texto.trim() || null,
    p_valoracion: filtros.valoracion || null,
    p_limite: CONSULTAS_POR_PAGINA,
    p_desplazamiento: pagina * CONSULTAS_POR_PAGINA,
  });
  if (error) throw new BitacoraError(error.code === "42501");
  return mapListado(data as BitacoraListadoResponse);
};

export const getDetalleBitacora = async (traceId: string): Promise<DetalleBitacora> => {
  const { data, error } = await supabase.rpc("agentes_bitacora_detalle", { p_trace_id: traceId });
  if (error) throw new BitacoraError(error.code === "42501");
  return mapDetalle(data as BitacoraPasoResponse[]);
};
