// TEMPORAL(F2-B2): se reemplaza por el ejecutor de F3-B4
//
// Ejecutor mínimo para el eco de la Fase 2 con la misma firma `EjecutarFlujo`:
// - recorre las transiciones desde `grafo.inicio` hasta `fin` y fusiona el estado parcial;
// - corta con ESCALAR si se pasa de `ctx.config.limites.maxPasos`;
// - registra una fila de bitácora por nodo con los tokens de las llamadas al modelo que
//   hizo ese nodo (envuelve `ctx.llm` para medirlas);
// - un ErrorProveedor termina en ESCALAR (sin reintento); cualquier otro error se registra
//   como ERROR y se propaga (el manejador responde 500).
// No hay pruebas propias de este archivo: se prueba a través de http/manejador_test.ts.

import type { FilaBitacora } from "../contract.ts";
import { ErrorProveedor, type LLMProvider, type UsoTokens } from "../providers/types.ts";
import type { ContextoNodo, EjecutarFlujo, EstadoFlujo, NombreNodo, Transicion } from "./types.ts";

interface Medicion {
  llamadas: number;
  uso: UsoTokens;
  modelo: string | null;
  esfuerzo: string | null;
  entrada: string | null;
  salida: string | null;
  respuestaId: string | null;
}

function medir(llm: LLMProvider): { llm: LLMProvider; medicion: Medicion } {
  const medicion: Medicion = {
    llamadas: 0,
    uso: { entrada: 0, cache: 0, salida: 0, razonamiento: 0 },
    modelo: null,
    esfuerzo: null,
    entrada: null,
    salida: null,
    respuestaId: null,
  };
  const envuelto: LLMProvider = {
    nombre: llm.nombre,
    async generar(llamada) {
      medicion.llamadas += 1;
      medicion.modelo = llamada.modelo;
      medicion.esfuerzo = llamada.esfuerzo;
      medicion.entrada = llamada.entrada;
      const r = await llm.generar(llamada);
      medicion.uso.entrada += r.uso.entrada;
      medicion.uso.cache += r.uso.cache;
      medicion.uso.salida += r.uso.salida;
      medicion.uso.razonamiento += r.uso.razonamiento;
      medicion.modelo = r.modelo;
      medicion.salida = JSON.stringify(r.salida);
      medicion.respuestaId = r.respuestaId;
      return r;
    },
  };
  return { llm: envuelto, medicion };
}

function fila(
  estado: EstadoFlujo,
  nodo: NombreNodo,
  proveedor: LLMProvider["nombre"],
  m: Medicion,
  inicio: Date,
  resultado: { estado: FilaBitacora["estado"]; error: string | null },
): FilaBitacora {
  const conLlm = m.llamadas > 0;
  return {
    trace_id: estado.trace_id,
    agente: nodo,
    proveedor: conLlm ? proveedor : "ninguno",
    modelo: m.modelo,
    esfuerzo: m.esfuerzo,
    inicio: inicio.toISOString(),
    fin: new Date().toISOString(),
    entrada: m.entrada,
    salida: m.salida,
    estado: resultado.estado,
    herramientas: null,
    tokens_entrada: conLlm ? m.uso.entrada : null,
    tokens_cache: conLlm ? m.uso.cache : null,
    tokens_salida: conLlm ? m.uso.salida : null,
    tokens_razonamiento: conLlm ? m.uso.razonamiento : null,
    respuesta_id: m.respuestaId,
    error: resultado.error,
  };
}

async function registrarSinRomper(ctx: ContextoNodo, f: FilaBitacora): Promise<void> {
  try {
    await ctx.bitacora.registrar(f);
  } catch (e) {
    console.error("bitácora: no se pudo registrar la fila", f.trace_id, e);
  }
}

export const ejecutarFlujo: EjecutarFlujo = async (inicial, ctx, grafo, opciones = {}) => {
  let estado: EstadoFlujo = { ...inicial };
  let actual: NombreNodo | "fin" = grafo.inicio;
  let pasos = 0;

  while (actual !== "fin") {
    if (pasos >= ctx.config.limites.maxPasos) {
      estado = { ...estado, estado: "ESCALAR", motivo: "se superó el máximo de pasos" };
      break;
    }
    const nombre: NombreNodo = actual;
    const nodo = grafo.nodos[nombre];
    if (!nodo) throw new Error(`nodo sin implementación en el grafo: ${nombre}`);
    pasos += 1;

    const { llm, medicion } = medir(ctx.llm);
    const inicio = new Date();
    try {
      const parcial = await nodo(estado, { ...ctx, llm });
      estado = {
        ...estado,
        ...parcial,
        intentos: { ...estado.intentos, [nombre]: (estado.intentos[nombre] ?? 0) + 1 },
      };
      await registrarSinRomper(
        ctx,
        fila(estado, nombre, ctx.llm.nombre, medicion, inicio, {
          estado: estado.estado === "FUERA_DE_ALCANCE" ? "RECHAZADO" : estado.estado,
          error: null,
        }),
      );
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      await registrarSinRomper(
        ctx,
        fila(estado, nombre, ctx.llm.nombre, medicion, inicio, { estado: "ERROR", error: mensaje }),
      );
      if (!(e instanceof ErrorProveedor)) throw e;
      estado = { ...estado, estado: "ESCALAR", motivo: `error del proveedor (${e.tipo})` };
      break;
    }

    const transicion: Transicion | undefined = grafo.transiciones[nombre];
    if (!transicion) throw new Error(`nodo sin transición en el grafo: ${nombre}`);
    actual = transicion(estado);
  }

  if (estado.estado === "ESCALAR" && opciones.notificador) {
    try {
      await opciones.notificador.notificarEscalamiento({
        trace_id: estado.trace_id,
        motivo: estado.motivo ?? "sin motivo",
      });
    } catch (e) {
      console.error("notificador: no se pudo avisar el escalamiento", estado.trace_id, e);
    }
  }
  return estado;
};
