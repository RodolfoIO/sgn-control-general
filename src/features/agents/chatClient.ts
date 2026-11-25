import { FunctionsHttpError } from "@supabase/supabase-js";

import { supabase } from "@/supabase/client";
import {
  chatRequestSchema,
  chatResponseSchema,
  errorChatSchema,
  LIMITES_PETICION,
  type ChatRequest,
  type ChatResponse,
  type CodigoErrorChat,
  type HistorialItem,
} from "@/features/agents/chat.contract";

const MENSAJES_ERROR: Record<CodigoErrorChat | "RESPUESTA_INVALIDA" | "SIN_CONEXION", string> = {
  PETICION_INVALIDA: "La pregunta no es válida. Revisa el texto e intenta de nuevo.",
  NO_AUTENTICADO: "Tu sesión expiró. Vuelve a iniciar sesión.",
  SIN_PERMISO: "No tienes permiso para usar el asistente.",
  METODO_NO_PERMITIDO: "El asistente rechazó la solicitud.",
  ERROR_INTERNO: "El asistente tuvo un problema. Intenta de nuevo en unos minutos.",
  RESPUESTA_INVALIDA: "El asistente devolvió una respuesta inesperada.",
  SIN_CONEXION: "No se pudo contactar al asistente. Revisa tu conexión.",
};

export class ChatClientError extends Error {
  readonly codigo: CodigoErrorChat | "RESPUESTA_INVALIDA" | "SIN_CONEXION";
  readonly traceId: string | null;

  constructor(codigo: ChatClientError["codigo"], traceId: string | null) {
    super(MENSAJES_ERROR[codigo]);
    this.name = "ChatClientError";
    this.codigo = codigo;
    this.traceId = traceId;
  }
}

/**
 * Arma el historial que se envía a /chat: solo turnos con texto, los más recientes primero
 * recortados al máximo permitido y cada texto truncado al límite del manejador.
 */
export const construirHistorial = (turnos: HistorialItem[]): HistorialItem[] =>
  turnos
    .filter((turno) => turno.texto.trim().length > 0)
    .slice(-LIMITES_PETICION.historialMax)
    .map((turno) => ({
      rol: turno.rol,
      texto: turno.texto.slice(0, LIMITES_PETICION.textoHistorialMax),
    }));

const leerErrorHttp = async (error: FunctionsHttpError, traceId: string): Promise<ChatClientError> => {
  try {
    const cuerpo = errorChatSchema.safeParse(await (error.context as Response).json());
    if (cuerpo.success) return new ChatClientError(cuerpo.data.error, cuerpo.data.trace_id ?? traceId);
  } catch { /* El cuerpo del error no siempre es JSON (p. ej. un 502 del gateway). */ }
  return new ChatClientError("ERROR_INTERNO", traceId);
};

/** Envía una pregunta a la Edge Function `chat` con el JWT del usuario (lo adjunta el cliente). */
export const enviarPregunta = async (peticion: ChatRequest): Promise<ChatResponse> => {
  const cuerpo = chatRequestSchema.safeParse(peticion);
  if (!cuerpo.success || cuerpo.data.pregunta.length > LIMITES_PETICION.preguntaMax) {
    throw new ChatClientError("PETICION_INVALIDA", peticion.trace_id);
  }

  const { data, error } = await supabase.functions.invoke("chat", { body: cuerpo.data });
  if (error instanceof FunctionsHttpError) throw await leerErrorHttp(error, peticion.trace_id);
  if (error) throw new ChatClientError("SIN_CONEXION", peticion.trace_id);

  const respuesta = chatResponseSchema.safeParse(data);
  if (!respuesta.success) throw new ChatClientError("RESPUESTA_INVALIDA", peticion.trace_id);
  return respuesta.data;
};
