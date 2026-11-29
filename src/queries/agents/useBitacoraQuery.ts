import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getBitacora, getDetalleBitacora } from "@/api/agents/bitacora.api";
import type { FiltrosBitacora } from "@/interfaces/agents/bitacora.interface";

const CLAVE = ["agents", "bitacora"] as const;

export const useBitacoraQuery = (filtros: FiltrosBitacora, pagina: number) =>
  useQuery({
    queryKey: [...CLAVE, "listado", filtros, pagina],
    queryFn: () => getBitacora(filtros, pagina),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 15_000,
  });

export const useDetalleBitacoraQuery = (traceId: string | null) =>
  useQuery({
    queryKey: [...CLAVE, "detalle", traceId],
    queryFn: () => getDetalleBitacora(traceId as string),
    enabled: traceId !== null,
    retry: false,
  });
