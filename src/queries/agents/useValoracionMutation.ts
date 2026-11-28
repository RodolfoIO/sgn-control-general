import { useMutation } from "@tanstack/react-query";

import { valorarEjecucion, type ValoracionInput } from "@/api/agents/feedback.api";

/** Valoración útil / no útil de una respuesta del asistente (RPC `agentes_valorar`). */
export const useValoracionMutation = () =>
  useMutation<number, Error, ValoracionInput>({
    mutationKey: ["agents", "valoracion"],
    mutationFn: valorarEjecucion,
  });
