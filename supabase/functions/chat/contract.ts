// Contrato del asistente multiagente (tarea F2-T1), congelado por el carril A.
// Fuente: docs/agentes/arquitectura/03-agentes-y-contrato.md y decisión D-010.
//
// Las extensiones del carril B están al final, en la sección "Extensiones del carril B":
// son aditivas (tipos derivados, campos opcionales, esquemas nuevos) y no cambian la
// forma de lo congelado, salvo `proveedor: "ninguno"` en la bitácora. Ver
// docs/agentes/decisiones.md (D-013) para su aprobación.
//
// El frontend NO importa este archivo (es Deno); C mantiene una copia de los tipos
// en src/features/agents/.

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

export const consultaChatSchema = z.strictObject({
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
  // Extensión B: "ninguno" para filas de nodos sin modelo (eco, prefiltro, verificador).
  proveedor: z.enum(["deepseek", "openai", "fake", "ninguno"]),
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
  // Extensiones B (opcionales): documentación del caso, agente de eco de la Fase 2 y
  // demoras simuladas por agente para probar timeouts y paralelismo.
  descripcion: z.string().optional(),
  eco: z.lazy(() => ecoSchema).optional(),
  demoras_ms: z.record(z.string(), z.number().int().nonnegative()).optional(),
  // Respuestas sucesivas de un agente (p. ej. el analista que inventa y luego corrige): la
  // n-ésima llamada devuelve el n-ésimo sobre y el último se repite. Cada sobre se valida con
  // el esquema del agente al usarse. Si existe, manda sobre el campo simple del agente.
  secuencias: z.record(z.string(), z.array(z.unknown()).min(1)).optional(),
});
export type EscenarioFake = z.infer<typeof escenarioFakeSchema>;

export const archivoEscenariosFakeSchema = z.strictObject({
  version: z.literal(1),
  escenarios: z.array(escenarioFakeSchema).min(1),
});
export type ArchivoEscenariosFake = z.infer<
  typeof archivoEscenariosFakeSchema
>;

// ---------------------------------------------------------------------------
// Extensiones del carril B (aditivas; D-013)
// ---------------------------------------------------------------------------

/** Catálogo cerrado como arreglo, para iterar. */
export const DOMINIOS: readonly Dominio[] = dominioSchema.options;

export type EstadoBitacora = z.infer<typeof estadoBitacoraSchema>;
export type ConsultaChat = z.infer<typeof consultaChatSchema>;

/** Tipos inferidos de cada sobre (el contrato solo exporta los esquemas). */
export type SobreComunicacionEntrada = z.infer<typeof comunicacionEntradaSchema>;
export type SobreOrquestador = z.infer<typeof orquestadorSchema>;
export type SobreDominio = z.infer<typeof dominioAgenteSchema>;
export type SobreAnalista = z.infer<typeof analistaSchema>;
export type SobreComunicacionSalida = z.infer<typeof comunicacionSalidaSchema>;

/** Agente de eco de la Fase 2 (H1). Se retira cuando existan los agentes reales. */
export const ecoDatosSchema = z.strictObject({ eco: z.string() });
export const ecoSchema = crearSobreAgenteSchema(ecoDatosSchema);
export type SobreEco = z.infer<typeof ecoSchema>;

/**
 * Límites de la petición que aplica el manejador después de `chatRequestSchema`
 * (protegen costo y contexto sin cambiar la forma congelada de la petición).
 */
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

/**
 * Fila de bitácora tal como la produce un nodo. `usuario_id` lo completa el registrador,
 * que se crea por petición con el usuario verificado del JWT (los nodos no lo conocen).
 */
export type RegistroEjecucion = Omit<BitacoraEjecucion, "usuario_id">;
