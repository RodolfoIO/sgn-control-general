// Manejador HTTP de /functions/v1/chat (tarea F2-B2).
//
// Todas las dependencias se inyectan para probarlo sin red (http/manejador_test.ts);
// el cableado real está en index.ts, único lugar que lee el entorno.
//
// Orden de evaluación (decisión documentada):
//   1. OPTIONS → 204 con CORS (preflight; el navegador no manda Authorization).
//   2. Método distinto de POST → 405.
//   3. Autenticación ANTES que el cuerpo: sin `Authorization: Bearer` o token inválido → 401.
//      Así un cliente sin sesión nunca obtiene información sobre la forma de la petición
//      y no se gasta trabajo parseando cuerpos de anónimos.
//   4. Sin permiso `asistente` → 403.
//   5. Cuerpo que no cumple `ChatRequest` → 400.
//   6. Flujo → 200 con `ChatResponse` (todos los estados de negocio son 200).
//   Un error dentro de un NODO (del proveedor o inesperado) no llega aquí: el ejecutor lo
//   convierte en ESCALAR controlado (200), con fila ERROR del nodo, fila "flujo" ESCALAR
//   y aviso. Cualquier error inesperado FUERA del flujo (verificador de JWT,
//   `crearContexto`, el propio ejecutor) → 500 genérico: nunca se filtra el mensaje interno; sí se
//   devuelve el trace_id (si ya se conocía) para buscar el detalle en los logs.

import type { UsuarioAutenticado, VerificadorJwt, VerificadorPermiso } from "../auth/types.ts";
import {
  type ContextoNodo,
  type EjecutarFlujo,
  type EstadoFlujo,
  estadoInicial,
  type Grafo,
  type Notificador,
} from "../flujo/types.ts";
import { conEnmascarado } from "../bitacora/enmascarar.ts";
import { crearEncabezadosCors, type EncabezadosCors } from "./cors.ts";
import { chatRequestSchema, chatResponseSchema, LIMITES_PETICION } from "../contract.ts";
import type { ChatRequest, ChatResponse, ErrorChat, EstadoChat } from "../contract.ts";

export interface DependenciasManejador {
  verificarJwt: VerificadorJwt;
  verificarPermiso: VerificadorPermiso;
  /** Arma el contexto de UNA petición: cliente RPC y bitácora con el JWT del usuario. */
  crearContexto: (
    jwt: string,
    usuario: UsuarioAutenticado,
  ) => ContextoNodo | Promise<ContextoNodo>;
  ejecutar: EjecutarFlujo;
  grafo: Grafo;
  notificador?: Notificador;
  /** Milisegundos actuales; inyectable para pruebas de duración. */
  reloj?: () => number;
  /** Encabezados CORS; por defecto los de `crearEncabezadosCors(undefined)`. */
  cors?: EncabezadosCors | ((req: Request) => EncabezadosCors);
  /** Destino de los errores internos (por defecto console.error). */
  registrarError?: (mensaje: string, detalle: unknown) => void;
}

/** Texto cuando el flujo termina sin `respuesta` (p. ej. un corte por ESCALAR). */
const RESPUESTA_POR_DEFECTO: Record<EstadoChat, string> = {
  OK: "",
  FALTA_INFO: "Necesito más información para responder.",
  SIN_DATOS: "No encontré datos para esa consulta.",
  ESCALAR: "No pude completar la consulta. Se avisó a una persona del equipo para revisarla.",
  FUERA_DE_ALCANCE: "Solo puedo responder preguntas sobre inventario, ingresos y eventos.",
};

const MENSAJES: Record<ErrorChat["error"], string> = {
  PETICION_INVALIDA: "La petición no tiene el formato esperado.",
  NO_AUTENTICADO: "Falta un token de sesión válido.",
  SIN_PERMISO: "No tienes permiso para usar el asistente.",
  METODO_NO_PERMITIDO: "Solo se acepta POST.",
  ERROR_INTERNO: "Ocurrió un error interno. Intenta de nuevo más tarde.",
};

const ESTADO_HTTP: Record<ErrorChat["error"], number> = {
  PETICION_INVALIDA: 400,
  NO_AUTENTICADO: 401,
  SIN_PERMISO: 403,
  METODO_NO_PERMITIDO: 405,
  ERROR_INTERNO: 500,
};

export function extraerBearer(encabezado: string | null): string | null {
  const m = /^Bearer\s+(\S+)\s*$/i.exec(encabezado ?? "");
  return m ? m[1] : null;
}

/**
 * Límites de costo y contexto que el contrato congelado no expresa (LIMITES_PETICION).
 * Se aplican después de `chatRequestSchema` para no cambiar su forma.
 */
export function excedeLimites(p: ChatRequest): boolean {
  return p.pregunta.length > LIMITES_PETICION.preguntaMax ||
    p.historial.length > LIMITES_PETICION.historialMax ||
    p.historial.some((h) => h.texto.length > LIMITES_PETICION.textoHistorialMax);
}

/** Arma `ChatResponse` a partir del estado final del flujo. */
export function aRespuestaChat(estado: EstadoFlujo, duracion_ms: number): ChatResponse {
  return {
    trace_id: estado.trace_id,
    estado: estado.estado,
    respuesta: estado.respuesta ?? RESPUESTA_POR_DEFECTO[estado.estado],
    faltante: estado.faltante,
    consultas: estado.resultados
      .filter((r) => r.sql !== null)
      .map((r) => ({ dominio: r.dominio, sql: r.sql as string, filas: r.filas.length })),
    duracion_ms: Math.max(0, Math.round(duracion_ms)),
  };
}

export function crearManejador(deps: DependenciasManejador): (req: Request) => Promise<Response> {
  const obtenerCors = typeof deps.cors === "function"
    ? deps.cors
    : () => deps.cors ?? crearEncabezadosCors(undefined);
  const reloj = deps.reloj ?? (() => performance.now());
  const registrarError = deps.registrarError ??
    ((mensaje: string, detalle: unknown) => console.error(mensaje, detalle));

  const json = (
    cors: EncabezadosCors,
    cuerpo: unknown,
    status: number,
    extra: Record<string, string> = {},
  ) =>
    new Response(JSON.stringify(cuerpo), {
      status,
      headers: { ...cors, ...extra, "Content-Type": "application/json; charset=utf-8" },
    });

  const error = (
    cors: EncabezadosCors,
    tipo: ErrorChat["error"],
    trace_id: string | null = null,
  ) => {
    const cuerpo: ErrorChat = { error: tipo, mensaje: MENSAJES[tipo], trace_id };
    const extra: Record<string, string> = tipo === "NO_AUTENTICADO"
      ? { "WWW-Authenticate": "Bearer" }
      : tipo === "METODO_NO_PERMITIDO"
      ? { "Allow": "POST, OPTIONS" }
      : {};
    return json(cors, cuerpo, ESTADO_HTTP[tipo], extra);
  };

  return async (req: Request): Promise<Response> => {
    const cors = obtenerCors(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return error(cors, "METODO_NO_PERMITIDO");

    const t0 = reloj();
    let traceId: string | null = null;
    try {
      const jwt = extraerBearer(req.headers.get("Authorization"));
      if (!jwt) return error(cors, "NO_AUTENTICADO");
      const usuario = await deps.verificarJwt(jwt);
      if (!usuario) return error(cors, "NO_AUTENTICADO");

      if (!(await deps.verificarPermiso(jwt, usuario.usuario_id))) return error(cors, "SIN_PERMISO");

      let cuerpo: unknown;
      try {
        cuerpo = await req.json();
      } catch {
        return error(cors, "PETICION_INVALIDA");
      }
      const peticion = chatRequestSchema.safeParse(cuerpo);
      if (!peticion.success || excedeLimites(peticion.data)) return error(cors, "PETICION_INVALIDA");
      traceId = peticion.data.trace_id;

      // El enmascarado se aplica aquí, no en el ejecutor ni solo en cada registrador: así
      // cualquier `crearContexto` (real o de prueba) persiste únicamente filas enmascaradas.
      const base = await deps.crearContexto(jwt, usuario);
      const ctx: ContextoNodo = { ...base, bitacora: conEnmascarado(base.bitacora) };
      const final = await deps.ejecutar(estadoInicial(peticion.data), ctx, deps.grafo, {
        notificador: deps.notificador,
      });

      const respuesta = chatResponseSchema.safeParse(aRespuestaChat(final, reloj() - t0));
      if (!respuesta.success) {
        registrarError("chat: la respuesta no cumple ChatResponse", {
          trace_id: traceId,
          detalle: respuesta.error.message,
        });
        return error(cors, "ERROR_INTERNO", traceId);
      }
      return json(cors, respuesta.data, 200);
    } catch (e) {
      registrarError("chat: error inesperado", {
        trace_id: traceId,
        detalle: e instanceof Error ? e.message : String(e),
      });
      return error(cors, "ERROR_INTERNO", traceId);
    }
  };
}
