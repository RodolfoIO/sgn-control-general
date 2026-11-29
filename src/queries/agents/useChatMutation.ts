import { useMutation } from "@tanstack/react-query";

import { construirHistorial, enviarPregunta } from "@/features/agents/chatClient";
import type { ChatResponse, HistorialItem } from "@/features/agents/chat.contract";

export interface EnviarPreguntaInput {
  pregunta: string;
  historial: HistorialItem[];
  /** Permite cancelar la consulta en curso (AbortController de la página). */
  signal?: AbortSignal;
}

/**
 * Una pregunta al asistente es un POST sin caché: se modela como mutación. El `trace_id` se
 * genera aquí, en el navegador, como pide el contrato, y agrupa la ejecución en la bitácora.
 */
export const useChatMutation = () =>
  useMutation<ChatResponse, Error, EnviarPreguntaInput>({
    mutationKey: ["agents", "chat"],
    retry: false,
    mutationFn: ({ pregunta, historial, signal }) =>
      enviarPregunta(
        {
          trace_id: crypto.randomUUID(),
          pregunta: pregunta.trim(),
          historial: construirHistorial(historial),
        },
        { signal },
      ),
  });
