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
import { ChatClientError } from "@/features/agents/chatErrors";
import { esModoSimulado, responderSimulado } from "@/features/agents/chatSimulado";

export { ChatClientError } from "@/features/agents/chatErrors";

export const TIMEOUT_CHAT_MS = 60_000;

export interface OpcionesEnvio {
  /** Cancela la consulta desde la interfaz. */
  signal?: AbortSignal;
  /** Tiempo máximo de espera antes de abandonar la petición. */
  timeoutMs?: number;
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

const codigoPorEstado = (estado: number): CodigoErrorChat => {
  if (estado === 401) return "NO_AUTENTICADO";
  if (estado === 403) return "SIN_PERMISO";
  if (estado === 400) return "PETICION_INVALIDA";
  if (estado === 405) return "METODO_NO_PERMITIDO";
  return "ERROR_INTERNO";
};

const leerErrorHttp = async (respuesta: Response, traceId: string): Promise<ChatClientError> => {
  try {
    const cuerpo = errorChatSchema.safeParse(await respuesta.json());
    if (cuerpo.success) return new ChatClientError(cuerpo.data.error, cuerpo.data.trace_id ?? traceId);
  } catch { /* El cuerpo del error no siempre es JSON (p. ej. un 502 del gateway). */ }
  return new ChatClientError(codigoPorEstado(respuesta.status), traceId);
};

const peticionReal = async (
  peticion: ChatRequest,
  { signal, timeoutMs = TIMEOUT_CHAT_MS }: OpcionesEnvio,
): Promise<ChatResponse> => {
  const { data: sesion } = await supabase.auth.getSession();
  const token = sesion.session?.access_token;
  if (!token) throw new ChatClientError("NO_AUTENTICADO", peticion.trace_id);

  const porTiempo = AbortSignal.timeout(timeoutMs);
  const senales = signal ? [signal, porTiempo] : [porTiempo];

  let respuesta: Response;
  try {
    respuesta = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(peticion),
      signal: AbortSignal.any(senales),
    });
  } catch {
    if (signal?.aborted) throw new ChatClientError("CANCELADO", peticion.trace_id);
    if (porTiempo.aborted) throw new ChatClientError("TIMEOUT", peticion.trace_id);
    throw new ChatClientError("SIN_CONEXION", peticion.trace_id);
  }

  if (!respuesta.ok) throw await leerErrorHttp(respuesta, peticion.trace_id);

  let cuerpo: unknown;
  try {
    cuerpo = await respuesta.json();
  } catch {
    throw new ChatClientError("RESPUESTA_INVALIDA", peticion.trace_id);
  }
  const validada = chatResponseSchema.safeParse(cuerpo);
  if (!validada.success) throw new ChatClientError("RESPUESTA_INVALIDA", peticion.trace_id);
  return validada.data;
};

/**
 * Envía una pregunta al asistente. Con `VITE_ASISTENTE_SIMULADO=true` responde un escenario local
 * sin tocar la red; sin la variable usa la Edge Function `chat` con el JWT de la sesión de Supabase.
 */
export const enviarPregunta = async (
  peticion: ChatRequest,
  opciones: OpcionesEnvio = {},
): Promise<ChatResponse> => {
  const cuerpo = chatRequestSchema.safeParse(peticion);
  if (!cuerpo.success || cuerpo.data.pregunta.length > LIMITES_PETICION.preguntaMax) {
    throw new ChatClientError("PETICION_INVALIDA", peticion.trace_id);
  }

  if (esModoSimulado()) return responderSimulado(cuerpo.data, opciones.signal);
  return peticionReal(cuerpo.data, opciones);
};
