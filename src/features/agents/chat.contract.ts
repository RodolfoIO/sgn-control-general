// Copia para el frontend del contrato de /functions/v1/chat (tarea F2-T1, congelado).
// Fuente de verdad: supabase/functions/chat/contract.ts. El frontend no importa código de
// Deno, así que esta copia debe mantenerse idéntica en forma; cualquier cambio del contrato
// requiere acuerdo de los tres carriles y un PR propio (docs/agentes/arquitectura/09-equipo-y-ramas.md).
// Solo se copian los esquemas que consume el navegador: petición, respuesta y errores HTTP.

import { z } from "zod";

export const dominioSchema = z.enum(["inventario", "ingresos", "eventos"]);
export type Dominio = z.infer<typeof dominioSchema>;

export const estadoChatSchema = z.enum([
  "OK",
  "FALTA_INFO",
  "SIN_DATOS",
  "ESCALAR",
  "FUERA_DE_ALCANCE",
]);
export type EstadoChat = z.infer<typeof estadoChatSchema>;

export const rolHistorialSchema = z.enum(["usuario", "asistente"]);
export const historialItemSchema = z.strictObject({
  rol: rolHistorialSchema,
  texto: z.string().min(1),
});
export type HistorialItem = z.infer<typeof historialItemSchema>;

export const chatRequestSchema = z.strictObject({
  trace_id: z.string().uuid(),
  pregunta: z.string().trim().min(1),
  historial: z.array(historialItemSchema),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const consultaChatSchema = z.strictObject({
  dominio: dominioSchema,
  sql: z.string().min(1),
  filas: z.number().int().nonnegative(),
});
export type ConsultaChat = z.infer<typeof consultaChatSchema>;

export const chatResponseSchema = z.strictObject({
  trace_id: z.string().uuid(),
  estado: estadoChatSchema,
  respuesta: z.string(),
  faltante: z.string().nullable(),
  consultas: z.array(consultaChatSchema),
  duracion_ms: z.number().int().nonnegative(),
});
export type ChatResponse = z.infer<typeof chatResponseSchema>;

/** Límites que el manejador aplica después de `chatRequestSchema` (extensión B, D-013). */
export const LIMITES_PETICION = {
  preguntaMax: 1000,
  historialMax: 20,
  textoHistorialMax: 4000,
} as const;

/** Cuerpo de los errores HTTP (400, 401, 403, 405, 500). */
export const errorChatSchema = z.strictObject({
  error: z.enum([
    "PETICION_INVALIDA",
    "NO_AUTENTICADO",
    "SIN_PERMISO",
    "METODO_NO_PERMITIDO",
    "ERROR_INTERNO",
  ]),
  mensaje: z.string(),
  trace_id: z.string().nullable(),
});
export type ErrorChat = z.infer<typeof errorChatSchema>;
export type CodigoErrorChat = ErrorChat["error"];
