// Ejecutor genérico del grafo (F3-B4, D-010). No conoce a los agentes: recorre
// `grafo.transiciones` desde `grafo.inicio` hasta `fin`, fusiona el estado, aplica el
// reintento uniforme, corta con ESCALAR y escribe una fila de bitácora por ejecución.

import type { z } from "zod";
import type { EstadoBitacora, EstadoRespuesta } from "../contract.ts";
import {
  ErrorProveedor,
  type LlamadaLLM,
  type LLMProvider,
  type UsoTokens,
} from "../providers/types.ts";
import type {
  ContextoNodo,
  EjecutarFlujo,
  EstadoFlujo,
  Grafo,
  Nodo,
  NombreNodo,
  OpcionesEjecutor,
  Transicion,
} from "./types.ts";

// ---------------------------------------------------------------------------
// Bitácora: una fila por ejecución de agente (también la usa el nodo `dominios`)
// ---------------------------------------------------------------------------

/** Lo que el llamador sabe decir del resultado para la fila de bitácora. */
export interface Descripcion {
  estado: EstadoBitacora;
  salida: unknown;
  herramientas?: unknown;
}

export interface Registro<T> {
  agente: string;
  trace_id: string;
  entrada: unknown;
  describir: (resultado: T) => Descripcion;
}

/** Proveedor medido → proveedor real. Evita que un sub-contexto mida dos veces. */
const BASES = new WeakMap<LLMProvider, LLMProvider>();
const MAX_TEXTO = 2000;

const texto = (v: unknown) => {
  const s = typeof v === "string" ? v : JSON.stringify(v ?? null);
  return s.length > MAX_TEXTO ? `${s.slice(0, MAX_TEXTO)}…` : s;
};

function medir(ctx: ContextoNodo) {
  const base = BASES.get(ctx.llm) ?? ctx.llm;
  const m = {
    llamadas: 0,
    uso: { entrada: 0, cache: 0, salida: 0, razonamiento: 0 } as UsoTokens,
    modelo: null as string | null,
    esfuerzo: null as string | null,
    respuestaId: null as string | null,
  };
  const sumar = (u?: UsoTokens) => {
    if (u) { for (const k of Object.keys(m.uso) as (keyof UsoTokens)[]) m.uso[k] += u[k]; }
  };
  const llm: LLMProvider = {
    nombre: base.nombre,
    async generar<T extends z.ZodType>(llamada: LlamadaLLM<T>) {
      m.llamadas += 1;
      m.modelo = llamada.modelo;
      m.esfuerzo = llamada.esfuerzo;
      try {
        const r = await base.generar(llamada);
        sumar(r.uso);
        m.modelo = r.modelo;
        m.respuestaId = r.respuestaId;
        return r;
      } catch (e) {
        if (e instanceof ErrorProveedor) {
          sumar(e.detalle.uso);
          m.respuestaId = e.detalle.respuestaId ?? m.respuestaId;
        }
        throw e;
      }
    },
  };
  BASES.set(llm, base);
  return { sub: { ...ctx, llm }, m };
}

/**
 * Ejecuta `fn` con un sub-contexto cuyo `llm` mide solo esta ejecución y escribe
 * EXACTAMENTE una fila (OK/… según `describir`, o ERROR si `fn` lanza). Si escribir
 * la bitácora falla, el flujo sigue.
 */
export async function ejecutarRegistrado<T>(
  ctx: ContextoNodo,
  reg: Registro<T>,
  fn: (sub: ContextoNodo) => Promise<T>,
): Promise<T> {
  const { sub, m } = medir(ctx);
  const inicio = new Date().toISOString();
  const escribir = async (d: Descripcion, error: string | null) => {
    const llamo = m.llamadas > 0;
    try {
      // PROVISIONAL(F2-B2): el registrador real enmascara `entrada`/`salida` antes de guardar.
      await ctx.bitacora.registrar({
        trace_id: reg.trace_id,
        agente: reg.agente,
        proveedor: llamo ? ctx.llm.nombre : "ninguno",
        modelo: m.modelo,
        esfuerzo: m.esfuerzo,
        inicio,
        fin: new Date().toISOString(),
        entrada: texto(reg.entrada),
        salida: d.salida === undefined ? null : texto(d.salida),
        estado: d.estado,
        herramientas: d.herramientas ?? null,
        tokens_entrada: llamo ? m.uso.entrada : null,
        tokens_cache: llamo ? m.uso.cache : null,
        tokens_salida: llamo ? m.uso.salida : null,
        tokens_razonamiento: llamo ? m.uso.razonamiento : null,
        respuesta_id: m.respuestaId,
        error: error === null ? null : texto(error),
      });
    } catch { /* la bitácora nunca tumba el flujo */ }
  };
  let resultado: T;
  try {
    resultado = await fn(sub);
  } catch (e) {
    await escribir(
      { estado: "ERROR", salida: undefined },
      e instanceof Error ? e.message : String(e),
    );
    throw e;
  }
  await escribir(reg.describir(resultado), null);
  return resultado;
}

/** Reintento uniforme: solo `salida_invalida`, hasta `reintentos` veces más. */
export async function conReintento<T>(fn: () => Promise<T>, reintentos: number): Promise<T> {
  for (let i = 0;; i++) {
    try {
      return await fn();
    } catch (e) {
      const invalida = e instanceof ErrorProveedor && e.tipo === "salida_invalida";
      if (!invalida || i >= reintentos) throw e;
    }
  }
}

/** Motivo sin datos sensibles: tipo de error, nunca el texto devuelto por el modelo. */
export function motivoDeError(quien: string, e: unknown, reintentos: number): string {
  if (!(e instanceof ErrorProveedor)) return `${quien}: error inesperado`;
  const tras = e.tipo === "salida_invalida" ? ` tras ${reintentos + 1} intentos` : "";
  return `${quien}: error del proveedor (${e.tipo})${tras}`;
}

export const estadoBitacora = (e: EstadoRespuesta): EstadoBitacora =>
  e === "FUERA_DE_ALCANCE" ? "RECHAZADO" : e;

/** Resumen para la bitácora: nunca las filas crudas, solo cuántas hay. */
export function resumir(e: Partial<EstadoFlujo>): unknown {
  const { historial: _h, resultados, ...resto } = e;
  return {
    ...resto,
    ...(resultados && {
      resultados: resultados.map((r) => ({
        dominio: r.dominio,
        estado: r.estado,
        filas: r.filas.length,
      })),
    }),
  };
}

// ---------------------------------------------------------------------------
// Ejecutor
// ---------------------------------------------------------------------------

/** Presupuesto global del flujo (docs/agentes/spike-deno.md): por debajo de los 150 s del router. */
export const PRESUPUESTO_POR_DEFECTO_MS = 120_000;
export const MOTIVO_PRESUPUESTO_AGOTADO = "presupuesto_agotado";

const RESPUESTA_POR_DEFECTO: Record<EstadoRespuesta, (e: EstadoFlujo) => string> = {
  OK: () => "Consulta completada.",
  FALTA_INFO: (e) =>
    `Necesito más información para responder${e.faltante ? `: ${e.faltante}` : "."}`,
  SIN_DATOS: () => "No encontré datos que respondan a tu pregunta con los criterios indicados.",
  ESCALAR: (e) =>
    e.motivo === MOTIVO_PRESUPUESTO_AGOTADO
      ? `La consulta tardó más de lo permitido y se detuvo. El caso quedó registrado para revisión (referencia ${e.trace_id}). Puede intentar con una pregunta más acotada.`
      : `No pude responder con seguridad. El caso quedó registrado para revisión (referencia ${e.trace_id}).`,
  FUERA_DE_ALCANCE: () =>
    "Solo puedo responder preguntas sobre inventario, ingresos y eventos de SGN Control.",
};

/** Fusión inmutable. Los nodos no tocan identidad ni `intentos`: eso es del ejecutor. */
function fusionar(e: EstadoFlujo, p: Partial<EstadoFlujo>, nodo: NombreNodo): EstadoFlujo {
  const { trace_id: _t, pregunta: _p, historial: _h, intentos: _i, ...cambios } = p;
  const intentos = { ...e.intentos, [nodo]: (e.intentos[nodo] ?? 0) + 1 };
  return Object.freeze({ ...e, ...cambios, intentos });
}

/**
 * Opciones del ejecutor que aún no están en `OpcionesEjecutor` (flujo/types.ts).
 * PROVISIONAL(F2-T1): propuesta de mover `presupuestoMs` y `reloj` a `OpcionesEjecutor`.
 */
export interface OpcionesEjecutorExtendidas extends OpcionesEjecutor {
  /**
   * Tiempo máximo del flujo completo. Se comprueba ANTES de iniciar cada nodo: si ya se superó,
   * no se inicia y el flujo termina en ESCALAR con motivo `presupuesto_agotado`. Un nodo en curso
   * no se interrumpe; lo acota el timeout por llamada del proveedor (20 s / 40 s).
   */
  presupuestoMs?: number;
  /** Reloj en milisegundos (inyectable para probar sin dormir). */
  reloj?: () => number;
}

export const ejecutarFlujo = (async (
  inicial: EstadoFlujo,
  ctx: ContextoNodo,
  grafo: Grafo,
  opciones: OpcionesEjecutorExtendidas = {},
): Promise<EstadoFlujo> => {
  const { maxPasos, reintentosSalidaInvalida: reintentos } = ctx.config.limites;
  const reloj = opciones.reloj ?? Date.now;
  const presupuesto = opciones.presupuestoMs ?? PRESUPUESTO_POR_DEFECTO_MS;
  const t0 = reloj();
  let estado: EstadoFlujo = Object.freeze({ ...inicial, intentos: { ...inicial.intentos } });
  let actual: NombreNodo | "fin" = grafo.inicio;
  let pasos = 0;
  let corte: string | null = null;

  while (actual !== "fin") {
    const nombre: NombreNodo = actual;
    const nodo: Nodo | undefined = grafo.nodos[nombre];
    const transicion: Transicion | undefined = grafo.transiciones[nombre];
    if (pasos >= maxPasos) corte = `se superó el máximo de ${maxPasos} pasos`;
    else if (reloj() - t0 >= presupuesto) corte = MOTIVO_PRESUPUESTO_AGOTADO;
    else if (!nodo || !transicion) corte = `nodo sin implementación o sin transición: ${nombre}`;
    if (corte || !nodo || !transicion) break;
    pasos += 1;
    try {
      const previo = estado;
      const parcial = await conReintento(() =>
        ejecutarRegistrado<Partial<EstadoFlujo>>(ctx, {
          agente: nombre,
          trace_id: previo.trace_id,
          entrada: resumir(previo),
          describir: (p) => ({
            estado: estadoBitacora(p.estado ?? previo.estado),
            salida: resumir(p),
          }),
        }, (sub) => nodo(previo, sub)), reintentos);
      estado = fusionar(estado, parcial, nombre);
      actual = transicion(estado);
    } catch (e) {
      corte = motivoDeError(nombre, e, reintentos);
      break;
    }
  }

  // Invariante genérico: un flujo no termina en OK sin una respuesta formateada.
  if (!corte && estado.estado === "OK" && estado.respuesta === null) {
    corte = estado.motivo ?? "el flujo terminó en OK sin respuesta";
  }
  if (corte) {
    estado = { ...estado, estado: "ESCALAR", motivo: corte, faltante: null, respuesta: null };
    await ejecutarRegistrado(ctx, {
      agente: "flujo",
      trace_id: estado.trace_id,
      entrada: { pasos, ms: reloj() - t0 },
      describir: () => ({ estado: "ESCALAR", salida: { motivo: corte } }),
    }, () => Promise.resolve(null));
  }
  estado = {
    ...estado,
    respuesta: estado.respuesta ?? RESPUESTA_POR_DEFECTO[estado.estado](estado),
  };

  if (estado.estado === "ESCALAR" && opciones.notificador) {
    // Sin datos sensibles: solo trace_id y un motivo sin cifras.
    const motivo = (estado.motivo ?? "sin motivo").replace(/\d[\d.,]*/g, "#").slice(0, 300);
    try {
      await opciones.notificador.notificarEscalamiento({ trace_id: estado.trace_id, motivo });
    } catch { /* un aviso fallido no cambia la respuesta */ }
  }
  return estado;
}) satisfies EjecutarFlujo;
