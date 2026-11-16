// Pruebas del endurecimiento del adaptador OpenAI (F8-B1): reintentos propios, retry-after,
// timeouts por agente y presupuesto global del flujo. Sin red: el cliente es un doble que
// falla a propósito y la espera es inyectada (no se duerme).

import { assert, assertEquals, assertRejects } from "@std/assert";
import { comunicacionEntradaSchema, ecoSchema } from "../contract.ts";
import { comunicacionEntrada } from "../agents/comunicacion/nodo.ts";
import { ejecutarFlujo, MOTIVO_PRESUPUESTO_AGOTADO } from "../flujo/ejecutor.ts";
import { crearCtx, estadoDe, nodoQueDevuelve } from "../flujo/dobles_prueba.ts";
import type { Grafo, Notificador } from "../flujo/types.ts";
import {
  clasificarError,
  type ClienteResponses,
  crearProveedorOpenAI,
  esperaExponencial,
  leerRetryAfter,
  type OpcionesOpenAI,
  type OpcionesPeticion,
  opcionesSdk,
  type RespuestaParseada,
  timeoutPara,
  TIMEOUTS_SPIKE,
} from "./openai.ts";
import { ErrorProveedor, type LlamadaLLM } from "./types.ts";
import type { z } from "zod";

const LLAVE = "sk-secreta-de-prueba-1234567890";

function llamada<T extends z.ZodType>(agente: string, esquema: T): LlamadaLLM<T> {
  return {
    agente,
    modelo: "modelo-prueba",
    esfuerzo: "none",
    sistema: "sistema",
    entrada: "entrada",
    esquema,
    maxTokensSalida: 100,
  };
}

const okEco: Partial<RespuestaParseada> = {
  status: "completed",
  output_parsed: { estado: "OK", datos: { eco: "x" }, mensaje: "m", faltante: null },
};

/** Error con la forma de los del SDK (status y headers), con la llave en el mensaje. */
function errorHttp(status: number | undefined, headers?: Record<string, string>, nombre?: string) {
  const e = new Error(`Error ${status}: Incorrect API key provided: ${LLAVE}`);
  if (nombre) e.name = nombre;
  return Object.assign(e, { status, headers: headers ? new Headers(headers) : undefined });
}

/** Cliente que recorre una secuencia de resultados (Error = rechazo); repite el último. */
function clienteSecuencia(pasos: (Partial<RespuestaParseada> | Error)[]) {
  const opciones: (OpcionesPeticion | undefined)[] = [];
  let n = 0;
  const cliente: ClienteResponses = {
    responses: {
      parse(_cuerpo, o) {
        opciones.push(o);
        const paso = pasos[Math.min(n++, pasos.length - 1)];
        if (paso instanceof Error) return Promise.reject(paso);
        return Promise.resolve({ id: `resp_${n}`, model: "gpt-x", output_parsed: null, ...paso });
      },
    },
  };
  return { cliente, opciones, llamadas: () => n };
}

function proveedor(cliente: ClienteResponses, extra: Partial<OpcionesOpenAI> = {}) {
  const esperas: number[] = [];
  const p = crearProveedorOpenAI({
    apiKey: LLAVE,
    cliente,
    esperar: (ms) => {
      esperas.push(ms);
      return Promise.resolve();
    },
    aleatorio: () => 0.5,
    ...extra,
  });
  return { p, esperas };
}

// ---------------------------------------------------------------------------
// Reintentos
// ---------------------------------------------------------------------------

Deno.test("openai: 429 → reintenta con espera exponencial y luego éxito", async () => {
  const c = clienteSecuencia([errorHttp(429), errorHttp(429), okEco]);
  const { p, esperas } = proveedor(c.cliente);
  const r = await p.generar(llamada("eco", ecoSchema));
  assertEquals(r.salida.datos.eco, "x");
  assertEquals(c.llamadas(), 3);
  // base 500 ms: intento 0 → 250..500 (0.5 → 375); intento 1 → 500..1000 (0.5 → 750).
  assertEquals(esperas, [375, 750]);
  for (const o of c.opciones) assertEquals(o?.maxRetries, 0, "el SDK nunca reintenta por su lado");
});

Deno.test("openai: 500 tres veces → error http tras 3 intentos (máx. 2 reintentos)", async () => {
  const c = clienteSecuencia([errorHttp(500)]);
  const { p, esperas } = proveedor(c.cliente);
  const e = await assertRejects(() => p.generar(llamada("eco", ecoSchema)), ErrorProveedor);
  assertEquals([e.tipo, e.detalle.status, c.llamadas(), esperas.length], ["http", 500, 3, 2]);
  assert(e.message.includes("3 intentos"), e.message);
  assert(!e.message.includes(LLAVE), "el mensaje no filtra la llave");
});

Deno.test("openai: error de red (sin status) se reintenta", async () => {
  const c = clienteSecuencia([errorHttp(undefined, undefined, "APIConnectionError"), okEco]);
  const { p } = proveedor(c.cliente);
  await p.generar(llamada("eco", ecoSchema));
  assertEquals(c.llamadas(), 2);
});

for (const status of [400, 401, 403, 404, 422]) {
  Deno.test(`openai: ${status} → sin reintento y sin filtrar la llave`, async () => {
    const c = clienteSecuencia([errorHttp(status), okEco]);
    const { p, esperas } = proveedor(c.cliente);
    const e = await assertRejects(() => p.generar(llamada("eco", ecoSchema)), ErrorProveedor);
    assertEquals([e.tipo, e.detalle.status, c.llamadas(), esperas], ["http", status, 1, []]);
    assert(!e.message.includes(LLAVE) && !e.message.includes("Incorrect"));
  });
}

Deno.test("openai: negativa, salida inválida e incompleta nunca se reintentan", async () => {
  const casos: [Partial<RespuestaParseada>, string][] = [
    [{
      status: "completed",
      output: [{ type: "message", content: [{ type: "refusal", refusal: "no" }] }],
    }, "negativa"],
    [{ status: "completed", output_parsed: { estado: "QUIZAS" } }, "salida_invalida"],
    [{ status: "incomplete", incomplete_details: { reason: "max_output_tokens" } }, "incompleta"],
  ];
  for (const [respuesta, tipo] of casos) {
    const c = clienteSecuencia([respuesta, okEco]);
    const { p } = proveedor(c.cliente);
    const e = await assertRejects(() => p.generar(llamada("eco", ecoSchema)), ErrorProveedor);
    assertEquals([e.tipo, c.llamadas()], [tipo, 1]);
  }
});

Deno.test("openai: retry-after (segundos) y retry-after-ms se respetan", async () => {
  const c = clienteSecuencia([
    errorHttp(429, { "retry-after": "2" }),
    errorHttp(503, { "retry-after-ms": "1500" }),
    okEco,
  ]);
  const { p, esperas } = proveedor(c.cliente);
  await p.generar(llamada("eco", ecoSchema));
  assertEquals(esperas, [2000, 1500]);
});

Deno.test("openai: retry-after mayor que el tope → no se reintenta", async () => {
  const c = clienteSecuencia([errorHttp(429, { "retry-after": "60" }), okEco]);
  const { p, esperas } = proveedor(c.cliente, { maxEsperaMs: 8_000 });
  const e = await assertRejects(() => p.generar(llamada("eco", ecoSchema)), ErrorProveedor);
  assertEquals([e.tipo, e.detalle.status, c.llamadas(), esperas], ["http", 429, 1, []]);
});

Deno.test("openai: maxReintentos configurable (0 = un solo intento)", async () => {
  const c = clienteSecuencia([errorHttp(429), okEco]);
  const { p } = proveedor(c.cliente, { maxReintentos: 0 });
  await assertRejects(() => p.generar(llamada("eco", ecoSchema)), ErrorProveedor);
  assertEquals(c.llamadas(), 1);
});

Deno.test("openai: leerRetryAfter, clasificarError y esperaExponencial", () => {
  assertEquals(leerRetryAfter(new Headers({ "retry-after": "3" })), 3000);
  assertEquals(leerRetryAfter({ "retry-after-ms": "250" }), 250);
  const ahora = Date.parse("2026-11-13T12:00:00Z");
  assertEquals(leerRetryAfter({ "retry-after": "Fri, 13 Nov 2026 12:00:05 GMT" }, ahora), 5000);
  assertEquals(leerRetryAfter({ "retry-after": "mañana" }), null);
  assertEquals(leerRetryAfter(undefined), null);
  assertEquals(clasificarError(errorHttp(502)).reintentable, true);
  assertEquals(clasificarError(errorHttp(400)).reintentable, false);
  assertEquals(clasificarError(new TypeError("fetch failed")).reintentable, true);
  assertEquals(clasificarError(new RangeError("bug")).reintentable, false);
  assertEquals(clasificarError(errorHttp(400, { "retry-after": "1" })).retryAfterMs, null);
  assertEquals(esperaExponencial(0, () => 0), 250);
  assertEquals(esperaExponencial(0, () => 1), 500);
  assertEquals(esperaExponencial(10, () => 1, 500, 8_000), 8_000, "con tope");
});

// ---------------------------------------------------------------------------
// Timeouts
// ---------------------------------------------------------------------------

Deno.test("openai: timeout por agente con los valores del spike", () => {
  assertEquals(timeoutPara("comunicacion_entrada"), 20_000);
  assertEquals(timeoutPara("comunicacion_salida"), 20_000);
  assertEquals(timeoutPara("orquestador"), 20_000);
  assertEquals(timeoutPara("dominio_inventario"), 40_000);
  assertEquals(timeoutPara("analista"), 40_000);
  assertEquals(timeoutPara("eco"), 40_000, "agente sin entrada → timeoutMs por defecto");
  assertEquals(timeoutPara("eco", { timeoutMs: 5_000 }), 5_000);
  assertEquals(timeoutPara("dominio_eventos", { timeoutsPorAgente: { dominio: 30_000 } }), 30_000);
  assertEquals(
    timeoutPara("dominio_eventos", { timeoutsPorAgente: { dominio_eventos: 10_000 } }),
    10_000,
  );
  assertEquals(TIMEOUTS_SPIKE.orquestador, 20_000);
});

Deno.test("openai: el SDK real se construye con maxRetries 0", () => {
  const o = opcionesSdk({ apiKey: "k" });
  assertEquals([o.maxRetries, o.timeout], [0, 40_000]);
  assertEquals(
    opcionesSdk({ apiKey: "k", timeoutsPorAgente: { analista: 60_000 } }).timeout,
    60_000,
  );
});

Deno.test("openai: el cliente que no responde se corta con timeout y no se reintenta", async () => {
  let llamadas = 0;
  let abortada = false;
  const cliente: ClienteResponses = {
    responses: {
      parse(_c, o) {
        llamadas++;
        // Un doble que ignora la señal: el corte del adaptador es duro igualmente.
        o?.signal?.addEventListener("abort", () => abortada = true);
        return new Promise(() => {});
      },
    },
  };
  const { p, esperas } = proveedor(cliente, {
    timeoutsPorAgente: { comunicacion_entrada: 15 },
  });
  const e = await assertRejects(
    () => p.generar(llamada("comunicacion_entrada", comunicacionEntradaSchema)),
    ErrorProveedor,
  );
  assertEquals([e.tipo, llamadas, esperas, abortada], ["timeout", 1, [], true]);
});

Deno.test("openai: un TimeoutError lanzado por el SDK → timeout", async () => {
  const c = clienteSecuencia([new DOMException("t", "TimeoutError") as unknown as Error, okEco]);
  const { p } = proveedor(c.cliente);
  const e = await assertRejects(() => p.generar(llamada("eco", ecoSchema)), ErrorProveedor);
  assertEquals([e.tipo, c.llamadas()], ["timeout", 1]);
});

// ---------------------------------------------------------------------------
// Integración con el ejecutor
// ---------------------------------------------------------------------------

const grafoComunicacion: Grafo = {
  inicio: "comunicacion_entrada",
  nodos: { comunicacion_entrada: comunicacionEntrada },
  transiciones: { comunicacion_entrada: () => "fin" },
};

Deno.test("flujo: 500 x3 en el proveedor → ESCALAR con motivo http y una fila ERROR", async () => {
  const c = clienteSecuencia([errorHttp(500)]);
  const { p } = proveedor(c.cliente);
  const ctx = crearCtx({ llm: p });
  const fin = await ejecutarFlujo(
    estadoDe({ pregunta: "¿Cuántos bienes hay?" }),
    ctx,
    grafoComunicacion,
  );
  assertEquals(fin.estado, "ESCALAR");
  assertEquals(fin.motivo, "comunicacion_entrada: error del proveedor (http)");
  assertEquals(c.llamadas(), 3, "el ejecutor no reintenta errores http (ya lo hizo el adaptador)");
  assertEquals(ctx.filas.map((f) => [f.agente, f.estado]), [
    ["comunicacion_entrada", "ERROR"],
    ["flujo", "ESCALAR"],
  ]);
  assert(ctx.filas.every((f) => !JSON.stringify(f).includes(LLAVE)));
});

Deno.test("flujo: 429 y luego éxito → el flujo sigue con una sola fila OK", async () => {
  const c = clienteSecuencia([errorHttp(429), {
    status: "completed",
    output_parsed: {
      estado: "OK",
      datos: { en_alcance: false, motivo: "tema_denegado:tema_ajeno", pregunta_normalizada: "" },
      mensaje: "Solo inventario, ingresos y eventos.",
      faltante: null,
    },
  }]);
  const { p } = proveedor(c.cliente);
  const ctx = crearCtx({ llm: p });
  const fin = await ejecutarFlujo(
    estadoDe({ pregunta: "¿Quién ganó ayer?" }),
    ctx,
    grafoComunicacion,
  );
  assertEquals(fin.estado, "FUERA_DE_ALCANCE");
  assertEquals(ctx.filas.map((f) => f.estado), ["RECHAZADO"]);
});

Deno.test("flujo: timeout del proveedor → ESCALAR (timeout)", async () => {
  const cliente: ClienteResponses = { responses: { parse: () => new Promise(() => {}) } };
  const { p } = proveedor(cliente, { timeoutsPorAgente: { comunicacion_entrada: 10 } });
  const fin = await ejecutarFlujo(
    estadoDe({ pregunta: "¿Cuántos bienes hay?" }),
    crearCtx({ llm: p }),
    grafoComunicacion,
  );
  assertEquals([fin.estado, fin.motivo], [
    "ESCALAR",
    "comunicacion_entrada: error del proveedor (timeout)",
  ]);
});

function relojFalso() {
  let ahora = 1_000_000;
  return { reloj: () => ahora, avanzar: (ms: number) => ahora += ms };
}

Deno.test("flujo: presupuesto agotado → no inicia el siguiente nodo, ESCALAR y aviso", async () => {
  const { reloj, avanzar } = relojFalso();
  const ejecutados: string[] = [];
  const nodoLento = (nombre: string, ms: number) => () => {
    ejecutados.push(nombre);
    avanzar(ms);
    return Promise.resolve({});
  };
  const g: Grafo = {
    inicio: "comunicacion_entrada",
    nodos: {
      comunicacion_entrada: nodoLento("comunicacion_entrada", 70_000),
      orquestador: nodoLento("orquestador", 60_000),
      dominios: nodoLento("dominios", 1),
    },
    transiciones: {
      comunicacion_entrada: () => "orquestador",
      orquestador: () => "dominios",
      dominios: () => "fin",
    },
  };
  const avisos: { trace_id: string; motivo: string }[] = [];
  const notificador: Notificador = {
    notificarEscalamiento: (a) => {
      avisos.push(a);
      return Promise.resolve();
    },
  };
  const ctx = crearCtx();
  const fin = await ejecutarFlujo(estadoDe(), ctx, g, { notificador, reloj });
  assertEquals(ejecutados, ["comunicacion_entrada", "orquestador"]);
  assertEquals([fin.estado, fin.motivo], ["ESCALAR", MOTIVO_PRESUPUESTO_AGOTADO]);
  assert(
    fin.respuesta?.includes("tardó más de lo permitido") && fin.respuesta.includes(fin.trace_id),
  );
  assertEquals(ctx.filas.at(-1)?.agente, "flujo");
  assertEquals(ctx.filas.at(-1)?.estado, "ESCALAR");
  assertEquals(avisos, [{ trace_id: fin.trace_id, motivo: MOTIVO_PRESUPUESTO_AGOTADO }]);
});

Deno.test("flujo: presupuesto configurable; dentro del presupuesto no corta", async () => {
  const { reloj, avanzar } = relojFalso();
  const g: Grafo = {
    inicio: "comunicacion_entrada",
    nodos: {
      comunicacion_entrada: () => {
        avanzar(5_000);
        return Promise.resolve({});
      },
      orquestador: nodoQueDevuelve({ respuesta: "listo" }),
    },
    transiciones: { comunicacion_entrada: () => "orquestador", orquestador: () => "fin" },
  };
  const ok = await ejecutarFlujo(estadoDe(), crearCtx(), g, { reloj });
  assertEquals([ok.estado, ok.respuesta], ["OK", "listo"]);
  const corto = await ejecutarFlujo(estadoDe(), crearCtx(), g, { reloj, presupuestoMs: 4_000 });
  assertEquals([corto.estado, corto.motivo], ["ESCALAR", MOTIVO_PRESUPUESTO_AGOTADO]);
});

Deno.test("flujo: presupuesto 0 → ESCALAR sin ejecutar ningún nodo", async () => {
  let ejecutado = false;
  const g: Grafo = {
    inicio: "comunicacion_entrada",
    nodos: {
      comunicacion_entrada: () => {
        ejecutado = true;
        return Promise.resolve({ respuesta: "x" });
      },
    },
    transiciones: { comunicacion_entrada: () => "fin" },
  };
  const fin = await ejecutarFlujo(estadoDe(), crearCtx(), g, { presupuestoMs: 0 });
  assertEquals([fin.estado, fin.motivo, ejecutado], ["ESCALAR", MOTIVO_PRESUPUESTO_AGOTADO, false]);
});
