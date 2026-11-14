// Tipos del flujo con forma de grafo (D-010, tarea F2-T1).
// Fuente: docs/agentes/arquitectura/03-agentes-y-contrato.md#forma-de-los-nodos-y-del-flujo
//
// PROVISIONAL(F2-T1): borrador del carril B, pendiente de aprobación de los tres carriles.

import type {
  Dominio,
  EstadoAgente,
  EstadoRespuesta,
  FilaBitacora,
  FilasConsulta,
  MensajeHistorial,
} from "../contract.ts";
import type { Esfuerzo, LLMProvider } from "../providers/types.ts";

export type { Dominio };

/**
 * Nodos del grafo. `eco` es el agente de la Fase 2 (H1) y se retira cuando el flujo
 * real (F3-B4) lo sustituya.
 */
export type NombreNodo =
  | "eco"
  | "comunicacion_entrada"
  | "orquestador"
  | "dominios"
  | "analista"
  | "verificador"
  | "comunicacion_salida";

/** Resultado de un agente de dominio, ya ejecutado contra la RPC. */
export interface ResultadoDominio {
  dominio: Dominio;
  estado: EstadoAgente;
  sql: string | null;
  vistas: string[];
  filas: FilasConsulta;
  mensaje: string;
  faltante: string | null;
}

export interface PlanOrquestador {
  dominios: Dominio[];
  requiere_analisis: boolean;
}

export interface Analisis {
  respuesta: string;
  cifras_usadas: number[];
}

export interface Verificacion {
  ok: boolean;
  /** Cifras de la respuesta que no aparecen en las filas ni se derivan de ellas. */
  no_encontradas: number[];
}

export interface EstadoFlujo {
  trace_id: string;
  pregunta: string;
  historial: MensajeHistorial[];
  estado: EstadoRespuesta;
  faltante: string | null;
  plan: PlanOrquestador | null;
  resultados: ResultadoDominio[];
  analisis: Analisis | null;
  respuesta: string | null;
  intentos: Partial<Record<NombreNodo, number>>;
  /** Motivo legible del último corte (ESCALAR, rechazo); va a la bitácora. */
  motivo: string | null;
  /**
   * Resultado del nodo `verificador` (null mientras no haya corrido). La transición
   * `verificador` decide el ciclo con `ok`; el analista, al regenerar, lee `no_encontradas`.
   * PROVISIONAL(F2-T1): sustituye al prefijo en `motivo`; pendiente de aprobación.
   */
  verificacion: Verificacion | null;
}

// ---------------------------------------------------------------------------
// Efectos: lo único que un nodo puede usar para hablar con el exterior
// ---------------------------------------------------------------------------

/**
 * Cliente de la RPC `public.agentes_ejecutar_consulta`, que reenvía el JWT del usuario.
 * PROVISIONAL(F4-A3): firma y formato de retorno pendientes de Rodolfo.
 */
export interface ClienteRPC {
  ejecutar(dominio: Dominio, sql: string): Promise<FilasConsulta>;
}

/**
 * Escribe una fila de bitácora por ejecución de agente.
 * PROVISIONAL(F2-A1): la implementación real llama a `public.agentes_registrar_ejecucion`.
 */
export interface Registrador {
  registrar(fila: FilaBitacora): Promise<void>;
}

/**
 * Avisa a una persona cuando el flujo termina en ESCALAR (F5-A1, carril A).
 * Lo usa el ejecutor, no los nodos. Nunca recibe datos sensibles: solo trace_id y motivo.
 */
export interface Notificador {
  notificarEscalamiento(aviso: { trace_id: string; motivo: string }): Promise<void>;
}

export interface ConfigAgente {
  modelo: string;
  esfuerzo: Esfuerzo;
  maxTokensSalida: number;
}

export interface ConfigAgentes {
  comunicacion: ConfigAgente;
  /**
   * PROVISIONAL(F2-T1): configuración propia del agente de comunicación de salida; por
   * defecto igual a `comunicacion` (OPENAI_MODEL_COMUNICACION_SALIDA para cambiarla).
   */
  comunicacionSalida: ConfigAgente;
  orquestador: ConfigAgente;
  dominio: ConfigAgente;
  analista: ConfigAgente;
  limites: {
    /** Máximo de nodos ejecutados antes de cortar con ESCALAR. */
    maxPasos: number;
    /** Reintentos de un nodo cuya salida del modelo es inválida (uniforme: 1). */
    reintentosSalidaInvalida: number;
    /** Ejecuciones máximas del analista (el ciclo verificador → analista). */
    maxIntentosAnalista: number;
    /** Filas máximas que se envían al analista. */
    maxFilasAnalista: number;
    /** LIMIT que el validador añade si falta o si es mayor. */
    limiteFilasSql: number;
  };
}

export interface ContextoNodo {
  llm: LLMProvider;
  rpc: ClienteRPC;
  bitacora: Registrador;
  config: ConfigAgentes;
}

// ---------------------------------------------------------------------------
// Nodos, transiciones y grafo
// ---------------------------------------------------------------------------

/** Un nodo es puro: solo produce efectos a través de `ctx`. */
export type Nodo = (
  estado: Readonly<EstadoFlujo>,
  ctx: ContextoNodo,
) => Promise<Partial<EstadoFlujo>>;

export type Transicion = (estado: Readonly<EstadoFlujo>) => NombreNodo | "fin";

/** Agente de dominio: lo invoca el nodo `dominios` en paralelo con los demás. */
export type AgenteDominio = (
  estado: Readonly<EstadoFlujo>,
  ctx: ContextoNodo,
) => Promise<ResultadoDominio>;

export interface Grafo {
  inicio: NombreNodo;
  nodos: Partial<Record<NombreNodo, Nodo>>;
  transiciones: Partial<Record<NombreNodo, Transicion>>;
}

export interface OpcionesEjecutor {
  notificador?: Notificador;
}

export type EjecutarFlujo = (
  estadoInicial: EstadoFlujo,
  ctx: ContextoNodo,
  grafo: Grafo,
  opciones?: OpcionesEjecutor,
) => Promise<EstadoFlujo>;

/** Estado inicial a partir de la petición validada. */
export function estadoInicial(
  p: { trace_id: string; pregunta: string; historial: MensajeHistorial[] },
): EstadoFlujo {
  return {
    trace_id: p.trace_id,
    pregunta: p.pregunta,
    historial: p.historial,
    estado: "OK",
    faltante: null,
    plan: null,
    resultados: [],
    analisis: null,
    respuesta: null,
    intentos: {},
    motivo: null,
    verificacion: null,
  };
}
