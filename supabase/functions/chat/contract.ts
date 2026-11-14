// Contrato del asistente multiagente (tarea F2-T1).
// Fuente: docs/agentes/arquitectura/03-agentes-y-contrato.md y decisión D-010.
//
// PROVISIONAL(F2-T1): borrador del carril B. Queda "congelado" cuando los tres
// carriles aprueben el PR del contrato. Cualquier cambio posterior requiere PR propio.
//
// El frontend NO importa este archivo (es Deno); C mantiene una copia de los tipos
// en src/features/agents/.

import { z } from "zod";

// ---------------------------------------------------------------------------
// Estados
// ---------------------------------------------------------------------------

/** Estados que puede devolver un agente dentro del sobre. */
export const EstadoAgente = z.enum(["OK", "FALTA_INFO", "SIN_DATOS", "ESCALAR"]);
export type EstadoAgente = z.infer<typeof EstadoAgente>;

/**
 * Estados de la respuesta de /chat. FUERA_DE_ALCANCE solo existe aquí: el agente
 * de comunicación lo expresa internamente como `en_alcance = false`.
 */
export const EstadoRespuesta = z.enum([
  "OK",
  "FALTA_INFO",
  "SIN_DATOS",
  "ESCALAR",
  "FUERA_DE_ALCANCE",
]);
export type EstadoRespuesta = z.infer<typeof EstadoRespuesta>;

/** Estados de una fila de la bitácora (incluye RECHAZADO y ERROR). */
export const EstadoBitacora = z.enum([
  "OK",
  "FALTA_INFO",
  "SIN_DATOS",
  "ESCALAR",
  "RECHAZADO",
  "ERROR",
]);
export type EstadoBitacora = z.infer<typeof EstadoBitacora>;

/** Catálogo cerrado de dominios. Un dominio fuera de esta lista nunca se ejecuta. */
export const Dominio = z.enum(["inventario", "ingresos", "eventos"]);
export type Dominio = z.infer<typeof Dominio>;
export const DOMINIOS: readonly Dominio[] = Dominio.options;

// ---------------------------------------------------------------------------
// Sobre común entre agentes
// ---------------------------------------------------------------------------

/**
 * Todos los agentes devuelven el mismo sobre. Para salidas estructuradas estrictas
 * todas las propiedades son requeridas: `faltante` es `string | null` (nullable, no
 * optional) y `datos` usa un esquema concreto por agente.
 */
export function sobre<T extends z.ZodType>(datos: T) {
  return z.object({
    estado: EstadoAgente,
    datos,
    mensaje: z.string(),
    faltante: z.string().nullable(),
  });
}

export const DatosComunicacionEntrada = z.object({
  en_alcance: z.boolean(),
  motivo: z.string(),
  pregunta_normalizada: z.string(),
});

export const DatosOrquestador = z.object({
  dominios: z.array(Dominio),
  requiere_analisis: z.boolean(),
});

export const DatosDominio = z.object({
  sql: z.string(),
  vistas: z.array(z.string()),
});

export const DatosAnalista = z.object({
  respuesta: z.string(),
  cifras_usadas: z.array(z.number()),
});

export const DatosComunicacionSalida = z.object({
  respuesta_formateada: z.string(),
});

/** Agente de eco de la Fase 2 (H1). Se retira cuando existan los agentes reales. */
export const DatosEco = z.object({ eco: z.string() });

export const SobreComunicacionEntrada = sobre(DatosComunicacionEntrada);
export const SobreOrquestador = sobre(DatosOrquestador);
export const SobreDominio = sobre(DatosDominio);
export const SobreAnalista = sobre(DatosAnalista);
export const SobreComunicacionSalida = sobre(DatosComunicacionSalida);
export const SobreEco = sobre(DatosEco);

export type SobreComunicacionEntrada = z.infer<typeof SobreComunicacionEntrada>;
export type SobreOrquestador = z.infer<typeof SobreOrquestador>;
export type SobreDominio = z.infer<typeof SobreDominio>;
export type SobreAnalista = z.infer<typeof SobreAnalista>;
export type SobreComunicacionSalida = z.infer<typeof SobreComunicacionSalida>;
export type SobreEco = z.infer<typeof SobreEco>;

// ---------------------------------------------------------------------------
// Contrato HTTP de /functions/v1/chat
// ---------------------------------------------------------------------------

export const LIMITES_PETICION = {
  preguntaMax: 1000,
  historialMax: 20,
  textoHistorialMax: 4000,
} as const;

export const MensajeHistorial = z.object({
  rol: z.enum(["usuario", "asistente"]),
  texto: z.string().max(LIMITES_PETICION.textoHistorialMax),
});
export type MensajeHistorial = z.infer<typeof MensajeHistorial>;

export const PeticionChat = z.object({
  trace_id: z.uuid(),
  pregunta: z.string().trim().min(1).max(LIMITES_PETICION.preguntaMax),
  historial: z.array(MensajeHistorial).max(LIMITES_PETICION.historialMax).default([]),
});
export type PeticionChat = z.infer<typeof PeticionChat>;

export const ConsultaEjecutada = z.object({
  dominio: Dominio,
  sql: z.string(),
  filas: z.number().int().nonnegative(),
});
export type ConsultaEjecutada = z.infer<typeof ConsultaEjecutada>;

/** HTTP 200 para todos los estados de negocio; 400/401/403 para errores de petición. */
export const RespuestaChat = z.object({
  trace_id: z.uuid(),
  estado: EstadoRespuesta,
  respuesta: z.string(),
  faltante: z.string().nullable(),
  consultas: z.array(ConsultaEjecutada),
  duracion_ms: z.number().int().nonnegative(),
});
export type RespuestaChat = z.infer<typeof RespuestaChat>;

/** Cuerpo de los errores HTTP (400, 401, 403, 405, 500). */
export const ErrorChat = z.object({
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
export type ErrorChat = z.infer<typeof ErrorChat>;

// ---------------------------------------------------------------------------
// RPC de consulta (carril A, F4-A3)
// ---------------------------------------------------------------------------

/**
 * PROVISIONAL(F4-A3): firma supuesta de `public.agentes_ejecutar_consulta(dominio text, sql text)`.
 * Se asume que devuelve `jsonb` con un arreglo de filas (`coalesce(jsonb_agg(t), '[]')`).
 * Confirmar con Rodolfo: formato de retorno, errores, timeout y límite de filas.
 */
export const FilasConsulta = z.array(z.record(z.string(), z.unknown()));
export type FilasConsulta = z.infer<typeof FilasConsulta>;

// ---------------------------------------------------------------------------
// Bitácora (carril A, F2-A1)
// ---------------------------------------------------------------------------

/**
 * PROVISIONAL(F2-A1): una fila de `agentes.agent_execution_log` tal como la envía la
 * función a `public.agentes_registrar_ejecucion()`. `id` y `usuario_id` los pone la
 * base (el usuario sale de `auth.uid()` dentro de la función SECURITY DEFINER).
 */
export const FilaBitacora = z.object({
  trace_id: z.uuid(),
  agente: z.string(),
  proveedor: z.enum(["openai", "fake", "ninguno"]),
  modelo: z.string().nullable(),
  esfuerzo: z.string().nullable(),
  inicio: z.iso.datetime(),
  fin: z.iso.datetime().nullable(),
  entrada: z.string().nullable(),
  salida: z.string().nullable(),
  estado: EstadoBitacora,
  herramientas: z.unknown().nullable(),
  tokens_entrada: z.number().int().nullable(),
  tokens_cache: z.number().int().nullable(),
  tokens_salida: z.number().int().nullable(),
  tokens_razonamiento: z.number().int().nullable(),
  respuesta_id: z.string().nullable(),
  error: z.string().nullable(),
});
export type FilaBitacora = z.infer<typeof FilaBitacora>;
