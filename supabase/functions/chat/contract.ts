import { z } from "zod";

export const dominioSchema = z.enum(["inventario", "ingresos", "eventos"]);
export type Dominio = z.infer<typeof dominioSchema>;

export const estadoAgenteSchema = z.enum([
  "OK",
  "FALTA_INFO",
  "SIN_DATOS",
  "ESCALAR",
]);
export type EstadoAgente = z.infer<typeof estadoAgenteSchema>;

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

const consultaChatSchema = z.strictObject({
  dominio: dominioSchema,
  sql: z.string().min(1),
  filas: z.number().int().nonnegative(),
});

export const chatResponseSchema = z.strictObject({
  trace_id: z.string().uuid(),
  estado: estadoChatSchema,
  respuesta: z.string(),
  faltante: z.string().nullable(),
  consultas: z.array(consultaChatSchema),
  duracion_ms: z.number().int().nonnegative(),
});
export type ChatResponse = z.infer<typeof chatResponseSchema>;

export function crearSobreAgenteSchema<T extends z.ZodType>(datos: T) {
  return z.strictObject({
    estado: estadoAgenteSchema,
    datos,
    mensaje: z.string(),
    faltante: z.string().nullable(),
  });
}

export const comunicacionEntradaDatosSchema = z.strictObject({
  en_alcance: z.boolean(),
  motivo: z.string(),
  pregunta_normalizada: z.string(),
});
export const comunicacionEntradaSchema = crearSobreAgenteSchema(
  comunicacionEntradaDatosSchema,
);

export const orquestadorDatosSchema = z.strictObject({
  dominios: z.array(dominioSchema),
  requiere_analisis: z.boolean(),
});
export const orquestadorSchema = crearSobreAgenteSchema(
  orquestadorDatosSchema,
);

export const dominioDatosSchema = z.strictObject({
  sql: z.string(),
  vistas: z.array(z.string()),
});
export const dominioAgenteSchema = crearSobreAgenteSchema(
  dominioDatosSchema,
);

export const analistaDatosSchema = z.strictObject({
  respuesta: z.string(),
  cifras_usadas: z.array(z.number()),
});
export const analistaSchema = crearSobreAgenteSchema(
  analistaDatosSchema,
);

export const comunicacionSalidaDatosSchema = z.strictObject({
  respuesta_formateada: z.string(),
});
export const comunicacionSalidaSchema = crearSobreAgenteSchema(
  comunicacionSalidaDatosSchema,
);

export const rpcEjecutarConsultaArgsSchema = z.strictObject({
  dominio: dominioSchema,
  sql: z.string().min(1),
});
export type RpcEjecutarConsultaArgs = z.infer<
  typeof rpcEjecutarConsultaArgsSchema
>;

export const rpcEjecutarConsultaResponseSchema = z.array(
  z.record(z.string(), z.unknown()),
);
export type RpcEjecutarConsultaResponse = z.infer<
  typeof rpcEjecutarConsultaResponseSchema
>;

export const estadoBitacoraSchema = z.enum([
  "OK",
  "FALTA_INFO",
  "SIN_DATOS",
  "ESCALAR",
  "RECHAZADO",
  "ERROR",
]);

export const bitacoraEjecucionSchema = z.strictObject({
  trace_id: z.string().uuid(),
  usuario_id: z.string().uuid(),
  agente: z.string().min(1),
  proveedor: z.enum(["openai", "fake"]),
  modelo: z.string().nullable(),
  esfuerzo: z.enum(["none", "low", "medium", "high"]).nullable(),
  inicio: z.string().datetime(),
  fin: z.string().datetime().nullable(),
  entrada: z.string().nullable(),
  salida: z.string().nullable(),
  estado: estadoBitacoraSchema.nullable(),
  herramientas: z.unknown().nullable(),
  tokens_entrada: z.number().int().nonnegative().nullable(),
  tokens_cache: z.number().int().nonnegative().nullable(),
  tokens_salida: z.number().int().nonnegative().nullable(),
  tokens_razonamiento: z.number().int().nonnegative().nullable(),
  respuesta_id: z.string().nullable(),
  error: z.string().nullable(),
});
export type BitacoraEjecucion = z.infer<typeof bitacoraEjecucionSchema>;

const dominiosEscenarioSchema = z.strictObject({
  inventario: dominioAgenteSchema.optional(),
  ingresos: dominioAgenteSchema.optional(),
  eventos: dominioAgenteSchema.optional(),
});

export const escenarioFakeSchema = z.strictObject({
  id: z.string().min(1),
  pregunta: z.string().min(1),
  comunicacion_entrada: comunicacionEntradaSchema.optional(),
  orquestador: orquestadorSchema.optional(),
  dominios: dominiosEscenarioSchema.optional(),
  analista: analistaSchema.optional(),
  comunicacion_salida: comunicacionSalidaSchema.optional(),
});
export type EscenarioFake = z.infer<typeof escenarioFakeSchema>;

export const archivoEscenariosFakeSchema = z.strictObject({
  version: z.literal(1),
  escenarios: z.array(escenarioFakeSchema).min(1),
});
export type ArchivoEscenariosFake = z.infer<
  typeof archivoEscenariosFakeSchema
>;
