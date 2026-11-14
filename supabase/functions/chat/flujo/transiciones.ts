// Tabla de transiciones del asistente (F3-B4, D-010) y validación del plan.
// Fuente: docs/agentes/arquitectura/03-agentes-y-contrato.md (tabla "Desde / Condición / Hacia").
//
// Regla de diseño: una transición SOLO elige el siguiente nodo (como `addConditionalEdges`
// en LangGraph); nunca cambia el estado. Lo que debe fijar estado lo hace un nodo:
//   - plan vacío / dominio inexistente → lo fija el paso `orquestador` (decorado con
//     `conValidacionDePlan`), y la transición vuelve a comprobar el plan (segunda capa);
//   - cifras no verificadas tras regenerar → la transición va a `fin` con estado OK sin
//     respuesta, y el invariante del ejecutor lo convierte en ESCALAR conservando `motivo`.

import { CONFIG_POR_DEFECTO } from "../config.ts";
import { DOMINIOS } from "../contract.ts";
import { crearNodoDominios } from "../nodos/dominios.ts";
import { nodoVerificador, verificacionFallida } from "../nodos/verificador.ts";
import type {
  AgenteDominio,
  ConfigAgentes,
  Dominio,
  EstadoFlujo,
  Grafo,
  Nodo,
  NombreNodo,
  PlanOrquestador,
  Transicion,
} from "./types.ts";

export type ValidacionPlan =
  | { ok: true; plan: PlanOrquestador }
  | { ok: false; estado: "FALTA_INFO" | "ESCALAR"; motivo: string };

/**
 * Valida el plan contra el catálogo cerrado (`DOMINIOS`) y contra los agentes registrados.
 * Los duplicados se eliminan (inofensivos); vacío → FALTA_INFO; desconocido → ESCALAR.
 */
export function validarPlan(
  plan: PlanOrquestador | null,
  registrados: readonly Dominio[],
): ValidacionPlan {
  if (!plan) return { ok: false, estado: "ESCALAR", motivo: "el orquestador no devolvió plan" };
  const dominios = [...new Set(plan.dominios)];
  if (dominios.length === 0) return { ok: false, estado: "FALTA_INFO", motivo: "plan vacío" };
  const fuera = dominios.filter((d) => !DOMINIOS.includes(d));
  if (fuera.length) {
    return {
      ok: false,
      estado: "ESCALAR",
      motivo: `dominio fuera del catálogo: ${fuera.join(", ")}`,
    };
  }
  const sinAgente = dominios.filter((d) => !registrados.includes(d));
  if (sinAgente.length) {
    return { ok: false, estado: "ESCALAR", motivo: `dominio sin agente: ${sinAgente.join(", ")}` };
  }
  return { ok: true, plan: { ...plan, dominios } };
}

const PREGUNTA_DOMINIO = "¿Tu pregunta es sobre inventario, ingresos o eventos?";

/** El código valida lo que el modelo propone: la validación es parte del paso `orquestador`. */
export function conValidacionDePlan(orquestador: Nodo, registrados: readonly Dominio[]): Nodo {
  return async (estado, ctx) => {
    const parcial = await orquestador(estado, ctx);
    if ((parcial.estado ?? estado.estado) !== "OK") return parcial;
    const v = validarPlan(parcial.plan ?? null, registrados);
    if (v.ok) return { ...parcial, plan: v.plan };
    return v.estado === "FALTA_INFO"
      ? {
        ...parcial,
        estado: v.estado,
        motivo: v.motivo,
        faltante: PREGUNTA_DOMINIO,
        respuesta: PREGUNTA_DOMINIO,
      }
      : { ...parcial, estado: v.estado, motivo: v.motivo, faltante: null, respuesta: null };
  };
}

/** La tabla, una función por nodo de origen. `limites` decide el único ciclo. */
export function crearTransiciones(opciones: {
  registrados: readonly Dominio[];
  limites?: Pick<ConfigAgentes["limites"], "maxIntentosAnalista">;
}): Partial<Record<NombreNodo, Transicion>> {
  const max = (opciones.limites ?? CONFIG_POR_DEFECTO.limites).maxIntentosAnalista;
  const ok = (e: Readonly<EstadoFlujo>) => e.estado === "OK";
  return {
    // en_alcance=false o estado ≠ OK → fin (FUERA_DE_ALCANCE / FALTA_INFO / ESCALAR)
    comunicacion_entrada: (e) => ok(e) ? "orquestador" : "fin",
    // plan vacío o fuera del catálogo → fin (el paso ya fijó FALTA_INFO o ESCALAR)
    orquestador: (e) => ok(e) && validarPlan(e.plan, opciones.registrados).ok ? "dominios" : "fin",
    // combinado ≠ OK → fin; OK con análisis → analista; OK sin análisis → salida
    dominios: (e) =>
      !ok(e) ? "fin" : e.plan?.requiere_analisis ? "analista" : "comunicacion_salida",
    analista: (e) => ok(e) ? "verificador" : "fin",
    // único ciclo: cifra no encontrada e intentos.analista < max → analista; si no, fin (ESCALAR)
    verificador: (e) =>
      !verificacionFallida(e)
        ? "comunicacion_salida"
        : (e.intentos.analista ?? 0) < max
        ? "analista"
        : "fin",
    comunicacion_salida: () => "fin",
  };
}

export interface NodosAsistente {
  comunicacion_entrada: Nodo;
  orquestador: Nodo;
  analista: Nodo;
  comunicacion_salida: Nodo;
}

/** Arma el grafo completo; `dominios` y `verificador` los aporta este carril. */
export function crearGrafoAsistente(opciones: {
  nodos: NodosAsistente;
  agentesDominio: Partial<Record<Dominio, AgenteDominio>>;
  limites?: Pick<ConfigAgentes["limites"], "maxIntentosAnalista">;
}): Grafo {
  const registrados = DOMINIOS.filter((d) => opciones.agentesDominio[d] !== undefined);
  return {
    inicio: "comunicacion_entrada",
    nodos: {
      ...opciones.nodos,
      orquestador: conValidacionDePlan(opciones.nodos.orquestador, registrados),
      dominios: crearNodoDominios(opciones.agentesDominio),
      verificador: nodoVerificador,
    },
    transiciones: crearTransiciones({ registrados, limites: opciones.limites }),
  };
}
