// Nodo `dominios` (F3-B4, D-010): ejecuta en paralelo los agentes de dominio del plan y
// combina sus estados con la regla congelada de 03-agentes-y-contrato.md.
//
// Cómo lo usan los agentes de dominio de la Fase 4 (F4-B4, F4-A5, F4-C1):
//   - Firma `AgenteDominio = (estado, ctx) => Promise<ResultadoDominio>`.
//   - Usan SOLO `ctx.llm` (agente "dominio_<d>") y `ctx.rpc`. El `ctx` que reciben es un
//     sub-contexto propio: su `llm` mide únicamente las llamadas de ese dominio.
//   - NO escriben la bitácora: este nodo escribe una fila "dominio_<d>" por ejecución con
//     `herramientas = { sql, vistas, filas }` tomados del ResultadoDominio devuelto.
//   - Pueden lanzar `ErrorProveedor`: `salida_invalida` se reintenta una vez (fila aparte);
//     cualquier otro error convierte a ese dominio en ESCALAR sin afectar a los demás.
//   - Si la RPC devuelve 0 filas basta con devolver estado OK: aquí se trata como SIN_DATOS.

import { DOMINIOS } from "../contract.ts";
import type { EstadoAgente } from "../contract.ts";
import { conReintento, ejecutarRegistrado, motivoDeError } from "../flujo/ejecutor.ts";
import type {
  AgenteDominio,
  ContextoNodo,
  Dominio,
  EstadoFlujo,
  Nodo,
  ResultadoDominio,
} from "../flujo/types.ts";

export interface Combinacion {
  estado: EstadoAgente;
  /** Dominios OK con filas: con ellos sigue el flujo. */
  conDatos: Dominio[];
  /** Dominios sin datos (útil para avisar al usuario en un OK parcial). */
  sinDatos: Dominio[];
  faltante: string | null;
  mensaje: string;
  motivo: string | null;
}

const escalar = (dominio: Dominio, mensaje: string): ResultadoDominio => ({
  dominio,
  estado: "ESCALAR",
  sql: null,
  vistas: [],
  filas: [],
  mensaje,
  faltante: null,
});

/** OK con 0 filas no es un OK: no hay nada que analizar. */
export const normalizarResultado = (r: ResultadoDominio): ResultadoDominio =>
  r.estado === "OK" && r.filas.length === 0 ? { ...r, estado: "SIN_DATOS" } : r;

/** Regla congelada: ESCALAR > FALTA_INFO > todos SIN_DATOS > OK parcial. Pura. */
export function combinarResultados(entrada: readonly ResultadoDominio[]): Combinacion {
  const rs = entrada.map(normalizarResultado);
  const de = (e: EstadoAgente) => rs.filter((r) => r.estado === e);
  const base = {
    conDatos: de("OK").map((r) => r.dominio),
    sinDatos: de("SIN_DATOS").map((r) => r.dominio),
  };
  if (rs.length === 0) {
    return { ...base, estado: "ESCALAR", faltante: null, mensaje: "", motivo: "sin dominios" };
  }
  const escalados = de("ESCALAR");
  if (escalados.length) {
    const motivo = `dominios que escalaron: ${escalados.map((r) => r.dominio).join(", ")}`;
    return { ...base, estado: "ESCALAR", faltante: null, mensaje: "", motivo };
  }
  const faltan = de("FALTA_INFO");
  if (faltan.length) {
    return {
      ...base,
      estado: "FALTA_INFO",
      faltante: faltan.map((r) => r.faltante).filter(Boolean).join("; ") || null,
      mensaje: faltan.map((r) => r.mensaje).join(" "),
      motivo: null,
    };
  }
  const estado: EstadoAgente = base.conDatos.length ? "OK" : "SIN_DATOS";
  return { ...base, estado, faltante: null, mensaje: "", motivo: null };
}

async function ejecutarDominio(
  dominio: Dominio,
  agente: AgenteDominio | undefined,
  estado: Readonly<EstadoFlujo>,
  ctx: ContextoNodo,
): Promise<ResultadoDominio> {
  // Defensa en profundidad: nunca se invoca algo fuera del catálogo o sin agente.
  if (!DOMINIOS.includes(dominio) || !agente) return escalar(dominio, "dominio sin agente");
  const reintentos = ctx.config.limites.reintentosSalidaInvalida;
  try {
    return await conReintento(
      () =>
        ejecutarRegistrado(ctx, {
          agente: `dominio_${dominio}`,
          trace_id: estado.trace_id,
          entrada: { dominio, pregunta: estado.pregunta },
          describir: (r) => ({
            estado: normalizarResultado(r).estado,
            salida: { estado: r.estado, mensaje: r.mensaje, faltante: r.faltante },
            herramientas: { sql: r.sql, vistas: r.vistas, filas: r.filas.length },
          }),
        }, async (sub) => normalizarResultado({ ...(await agente(estado, sub)), dominio })),
      reintentos,
    );
  } catch (e) {
    return escalar(dominio, motivoDeError(`dominio_${dominio}`, e, reintentos));
  }
}

export function crearNodoDominios(agentes: Partial<Record<Dominio, AgenteDominio>>): Nodo {
  return async (estado, ctx) => {
    const dominios = [...new Set(estado.plan?.dominios ?? [])];
    if (dominios.length === 0) return { estado: "ESCALAR", motivo: "nodo dominios sin plan" };
    // allSettled + try/catch por dominio: un dominio que falla no tumba a los demás.
    const asentados = await Promise.allSettled(
      dominios.map((d) => ejecutarDominio(d, agentes[d], estado, ctx)),
    );
    const resultados = asentados.map((a, i) =>
      a.status === "fulfilled" ? a.value : escalar(dominios[i], "error inesperado")
    );
    const c = combinarResultados(resultados);
    return {
      estado: c.estado,
      resultados,
      faltante: c.faltante,
      motivo: c.motivo,
      respuesta: c.estado === "FALTA_INFO" ? c.mensaje || null : null,
    };
  };
}
