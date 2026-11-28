import type { CodigoErrorChat } from "@/features/agents/chat.contract";

export type CodigoErrorCliente =
  | CodigoErrorChat
  | "RESPUESTA_INVALIDA"
  | "SIN_CONEXION"
  | "TIMEOUT"
  | "CANCELADO";

const MENSAJES_ERROR: Record<CodigoErrorCliente, string> = {
  PETICION_INVALIDA: "La pregunta no es válida. Revisa el texto e intenta de nuevo.",
  NO_AUTENTICADO: "Tu sesión expiró. Vuelve a iniciar sesión.",
  SIN_PERMISO: "No tienes permiso para usar el asistente.",
  METODO_NO_PERMITIDO: "El asistente rechazó la solicitud.",
  ERROR_INTERNO: "El asistente tuvo un problema. Intenta de nuevo en unos minutos.",
  RESPUESTA_INVALIDA: "El asistente devolvió una respuesta inesperada.",
  SIN_CONEXION: "No se pudo contactar al asistente. Revisa tu conexión.",
  TIMEOUT: "El asistente tardó demasiado en responder. Intenta de nuevo.",
  CANCELADO: "Consulta cancelada.",
};

/** Errores que no se arreglan reintentando la misma petición. */
const CODIGOS_SIN_REINTENTO: ReadonlySet<CodigoErrorCliente> = new Set([
  "NO_AUTENTICADO",
  "SIN_PERMISO",
  "PETICION_INVALIDA",
  "METODO_NO_PERMITIDO",
  "CANCELADO",
]);

export class ChatClientError extends Error {
  readonly codigo: CodigoErrorCliente;
  readonly traceId: string | null;

  constructor(codigo: CodigoErrorCliente, traceId: string | null) {
    super(MENSAJES_ERROR[codigo]);
    this.name = "ChatClientError";
    this.codigo = codigo;
    this.traceId = traceId;
  }

  get reintentable(): boolean {
    return !CODIGOS_SIN_REINTENTO.has(this.codigo);
  }
}
