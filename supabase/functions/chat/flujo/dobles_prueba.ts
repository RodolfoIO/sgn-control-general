// Dobles de prueba del flujo (F3-B4). Solo los importan los *_test.ts.
//
// PROVISIONAL(F3-B2/F3-B3/F5-B2/F3-B5): los nodos de aquí imitan las convenciones
// acordadas para `comunicacion_entrada`, `orquestador`, `analista` y
// `comunicacion_salida`; los nodos reales viven en agents/<nombre>/nodo.ts.
// PROVISIONAL(F4-B4): el agente de dominio falso imita la plantilla de Inventario.

import {
  analistaSchema,
  comunicacionEntradaSchema,
  comunicacionSalidaSchema,
  dominioAgenteSchema,
  orquestadorSchema,
} from "../contract.ts";
import type { Dominio, RegistroEjecucion, RpcEjecutarConsultaResponse } from "../contract.ts";
import { CONFIG_POR_DEFECTO } from "../config.ts";
import { crearProveedorFake, type Escenario } from "../providers/fake.ts";
import type { LLMProvider, UsoTokens } from "../providers/types.ts";
import type {
  AgenteDominio,
  ConfigAgentes,
  ContextoNodo,
  EstadoFlujo,
  Nodo,
  ResultadoDominio,
} from "./types.ts";
import { estadoInicial } from "./types.ts";
import type { NodosAsistente } from "./transiciones.ts";

export const TRACE = "00000000-0000-4000-8000-000000000001";

export const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const sobre = (datos: unknown, extra: Record<string, unknown> = {}) => ({
  estado: "OK",
  datos,
  mensaje: "m",
  faltante: null,
  ...extra,
});

export function estadoDe(p: Partial<EstadoFlujo> = {}): EstadoFlujo {
  return { ...estadoInicial({ trace_id: TRACE, pregunta: "p", historial: [] }), ...p };
}

/** Proveedor que suma TODO el uso real, para comprobar que la bitácora no duplica. */
export function conTotal(base: LLMProvider) {
  const total: UsoTokens = { entrada: 0, cache: 0, salida: 0, razonamiento: 0 };
  const llm: LLMProvider = {
    nombre: base.nombre,
    async generar(llamada) {
      const r = await base.generar(llamada);
      for (const k of Object.keys(total) as (keyof UsoTokens)[]) total[k] += r.uso[k];
      return r;
    },
  };
  return { llm, total };
}

export interface CtxPrueba extends ContextoNodo {
  filas: RegistroEjecucion[];
}

export function crearCtx(opciones: {
  llm?: LLMProvider;
  escenarios?: Escenario[];
  rpc?: Partial<Record<Dominio, RpcEjecutarConsultaResponse>>;
  demorasRpc?: Partial<Record<Dominio, number>>;
  limites?: Partial<ConfigAgentes["limites"]>;
  bitacoraFalla?: boolean;
} = {}): CtxPrueba {
  const filas: RegistroEjecucion[] = [];
  return {
    filas,
    llm: opciones.llm ?? crearProveedorFake({ escenarios: opciones.escenarios ?? [] }),
    rpc: {
      async ejecutar(dominio) {
        await esperar(opciones.demorasRpc?.[dominio] ?? 0);
        return opciones.rpc?.[dominio] ?? [];
      },
    },
    bitacora: {
      registrar(fila) {
        if (opciones.bitacoraFalla) return Promise.reject(new Error("bitácora caída"));
        filas.push(fila);
        return Promise.resolve();
      },
    },
    config: {
      ...CONFIG_POR_DEFECTO,
      limites: { ...CONFIG_POR_DEFECTO.limites, ...opciones.limites },
    },
  };
}

const llamar = <T extends Parameters<LLMProvider["generar"]>[0]["esquema"]>(
  ctx: ContextoNodo,
  agente: string,
  esquema: T,
  e: Readonly<EstadoFlujo>,
  entrada = e.pregunta,
) =>
  ctx.llm.generar({
    agente,
    modelo: ctx.config.comunicacion.modelo,
    esfuerzo: "none",
    sistema: `sistema ${agente}`,
    entrada,
    esquema,
    maxTokensSalida: 100,
    claveEscenario: e.pregunta,
  });

export const nodosFalsos: NodosAsistente = {
  async comunicacion_entrada(e, ctx) {
    const { salida: s } = await llamar(ctx, "comunicacion_entrada", comunicacionEntradaSchema, e);
    if (!s.datos.en_alcance) {
      return { estado: "FUERA_DE_ALCANCE", respuesta: s.mensaje, motivo: s.datos.motivo };
    }
    if (s.estado !== "OK") {
      return {
        estado: s.estado,
        faltante: s.faltante,
        respuesta: s.mensaje,
        motivo: s.datos.motivo,
      };
    }
    return { estado: "OK" };
  },
  async orquestador(e, ctx) {
    const { salida: s } = await llamar(ctx, "orquestador", orquestadorSchema, e);
    return {
      estado: s.estado,
      plan: s.datos,
      faltante: s.faltante,
      respuesta: s.estado === "OK" ? null : s.mensaje,
    };
  },
  async analista(e, ctx) {
    const { salida: s } = await llamar(ctx, "analista", analistaSchema, e);
    return { estado: s.estado, analisis: s.datos };
  },
  async comunicacion_salida(e, ctx) {
    const entrada = e.analisis?.respuesta ?? `filas: ${e.resultados.map((r) => r.filas.length)}`;
    const { salida: s } = await llamar(
      ctx,
      "comunicacion_salida",
      comunicacionSalidaSchema,
      e,
      entrada,
    );
    return { respuesta: s.datos.respuesta_formateada };
  },
};

/** Agente de dominio falso: llama al modelo (dominio_<d>) y a la RPC del contexto. */
export function agenteFalso(dominio: Dominio): AgenteDominio {
  return async (e, ctx): Promise<ResultadoDominio> => {
    const { salida: s } = await llamar(ctx, `dominio_${dominio}`, dominioAgenteSchema, e);
    const filas = s.estado === "OK" ? await ctx.rpc.ejecutar(dominio, s.datos.sql) : [];
    return {
      dominio,
      estado: s.estado,
      sql: s.datos.sql,
      vistas: s.datos.vistas,
      filas,
      mensaje: s.mensaje,
      faltante: s.faltante,
    };
  };
}

/** Agente de dominio sin LLM que tarda `ms` y devuelve un resultado fijo. */
export function agenteFijo(
  dominio: Dominio,
  r: Partial<ResultadoDominio> = {},
  ms = 0,
): AgenteDominio {
  return async () => {
    await esperar(ms);
    return {
      dominio,
      estado: "OK",
      sql: "select 1",
      vistas: [],
      filas: [{ total: 1 }],
      mensaje: "",
      faltante: null,
      ...r,
    };
  };
}

export const nodoQueDevuelve = (p: Partial<EstadoFlujo>): Nodo => () => Promise.resolve(p);
