import { assert, assertEquals } from "@std/assert";
import type { Dominio } from "../contract.ts";
import { crearProveedorFake, type Escenario } from "../providers/fake.ts";
import type { Notificador } from "./types.ts";
import { ejecutarFlujo } from "./ejecutor.ts";
import { crearGrafoAsistente } from "./transiciones.ts";
import {
  agenteFalso,
  conTotal,
  crearCtx,
  estadoDe,
  nodoQueDevuelve,
  nodosFalsos,
  sobre,
} from "./dobles_prueba.ts";
import type { Grafo } from "./types.ts";

const P = "¿cuántos bienes hay?";
const grafo = (dominios: Dominio[] = ["inventario", "ingresos"]) =>
  crearGrafoAsistente({
    nodos: nodosFalsos,
    agentesDominio: Object.fromEntries(dominios.map((d) => [d, agenteFalso(d)])),
  });
const escenario = (
  respuestas: Record<string, unknown>,
): Escenario[] => [{ pregunta: P, respuestas }];
const inicial = () => estadoDe({ pregunta: P });
const plan = (dominios: string[], requiere_analisis = true) =>
  sobre({ dominios, requiere_analisis });

function notificadorDoble(falla = false) {
  const avisos: { trace_id: string; motivo: string }[] = [];
  const n: Notificador = {
    notificarEscalamiento(a) {
      avisos.push(a);
      return falla ? Promise.reject(new Error("smtp caído")) : Promise.resolve();
    },
  };
  return { n, avisos };
}

Deno.test("ejecutor: camino feliz con análisis, una fila por nodo y por dominio", async () => {
  const { llm, total } = conTotal(crearProveedorFake({
    escenarios: escenario({ orquestador: plan(["inventario", "ingresos"]) }),
  }));
  const ctx = crearCtx({ llm, rpc: { inventario: [{ total: 3 }], ingresos: [{ total: 9 }] } });
  const fin = await ejecutarFlujo(inicial(), ctx, grafo());
  assertEquals(fin.estado, "OK");
  assertEquals(fin.respuesta, "Respuesta simulada sin cifras.");
  assertEquals(ctx.filas.map((f) => f.agente).sort(), [
    "analista",
    "comunicacion_entrada",
    "comunicacion_salida",
    "dominio_ingresos",
    "dominio_inventario",
    "dominios",
    "orquestador",
    "verificador",
  ]);
  assertEquals(fin.intentos, {
    comunicacion_entrada: 1,
    orquestador: 1,
    dominios: 1,
    analista: 1,
    verificador: 1,
    comunicacion_salida: 1,
  });
  // Tokens sin doble conteo: la suma de la bitácora es exactamente el uso real.
  const suma = (k: "tokens_entrada" | "tokens_salida") =>
    ctx.filas.reduce((a, f) => a + (f[k] ?? 0), 0);
  assertEquals([suma("tokens_entrada"), suma("tokens_salida")], [total.entrada, total.salida]);
  for (const nombre of ["dominios", "verificador"]) {
    const f = ctx.filas.find((x) => x.agente === nombre)!;
    assertEquals([f.proveedor, f.tokens_entrada, f.modelo], ["ninguno", null, null]);
  }
  const dom = ctx.filas.find((f) => f.agente === "dominios")!;
  assert(!dom.salida?.includes('"total"'), "la bitácora no guarda filas crudas");
});

Deno.test("ejecutor: dominios OK sin análisis → comunicacion_salida sin llamar al analista", async () => {
  const llm = crearProveedorFake({
    escenarios: escenario({ orquestador: plan(["inventario"], false) }),
  });
  const ctx = crearCtx({ llm, rpc: { inventario: [{ total: 3 }] } });
  const fin = await ejecutarFlujo(inicial(), ctx, grafo());
  assertEquals(fin.estado, "OK");
  assert(!llm.llamadas.some((l) => l.agente === "analista"));
});

Deno.test("ejecutor: fuera de alcance → FUERA_DE_ALCANCE sin llamar a dominios (RECHAZADO)", async () => {
  const llm = crearProveedorFake({
    escenarios: escenario({
      comunicacion_entrada: sobre(
        { en_alcance: false, motivo: "tema ajeno", pregunta_normalizada: P },
        { mensaje: "No puedo ayudar con eso." },
      ),
    }),
  });
  const ctx = crearCtx({ llm });
  const fin = await ejecutarFlujo(inicial(), ctx, grafo());
  assertEquals([fin.estado, fin.respuesta, fin.motivo], [
    "FUERA_DE_ALCANCE",
    "No puedo ayudar con eso.",
    "tema ajeno",
  ]);
  assertEquals(llm.llamadas.map((l) => l.agente), ["comunicacion_entrada"]);
  assertEquals(ctx.filas.map((f) => f.estado), ["RECHAZADO"]);
});

Deno.test("ejecutor: comunicación pide información → FALTA_INFO con faltante", async () => {
  const llm = crearProveedorFake({
    escenarios: escenario({
      comunicacion_entrada: sobre(
        { en_alcance: true, motivo: "ambigua", pregunta_normalizada: P },
        { estado: "FALTA_INFO", faltante: "instalación", mensaje: "¿De qué instalación?" },
      ),
    }),
  });
  const fin = await ejecutarFlujo(inicial(), crearCtx({ llm }), grafo());
  assertEquals([fin.estado, fin.faltante, fin.respuesta], [
    "FALTA_INFO",
    "instalación",
    "¿De qué instalación?",
  ]);
});

Deno.test("ejecutor: plan vacío → FALTA_INFO sin llamar a dominios", async () => {
  const llm = crearProveedorFake({ escenarios: escenario({ orquestador: plan([]) }) });
  const fin = await ejecutarFlujo(inicial(), crearCtx({ llm }), grafo());
  assertEquals(fin.estado, "FALTA_INFO");
  assert(fin.faltante && fin.respuesta);
  assert(!llm.llamadas.some((l) => l.agente.startsWith("dominio_")));
});

Deno.test("ejecutor: dominio del catálogo sin agente registrado → ESCALAR y no se invoca", async () => {
  const llm = crearProveedorFake({ escenarios: escenario({ orquestador: plan(["eventos"]) }) });
  const { n, avisos } = notificadorDoble();
  const fin = await ejecutarFlujo(inicial(), crearCtx({ llm }), grafo(), { notificador: n });
  assertEquals(fin.estado, "ESCALAR");
  assert(fin.motivo?.includes("eventos"));
  assert(!llm.llamadas.some((l) => l.agente.startsWith("dominio_")));
  assertEquals(avisos.length, 1);
});

Deno.test("ejecutor: salida inválida → un reintento con éxito → sigue", async () => {
  const llm = crearProveedorFake({
    escenarios: escenario({
      orquestador: [{ __error__: "salida_invalida" }, plan(["inventario"])],
    }),
  });
  const ctx = crearCtx({ llm, rpc: { inventario: [{ total: 1 }] } });
  const fin = await ejecutarFlujo(inicial(), ctx, grafo());
  assertEquals(fin.estado, "OK");
  assertEquals(
    ctx.filas.filter((f) => f.agente === "orquestador").map((f) => f.estado),
    ["ERROR", "OK"],
  );
  assertEquals(fin.intentos.orquestador, 1, "un reintento no cuenta como otra ejecución lógica");
});

Deno.test("ejecutor: salida inválida dos veces → ESCALAR, filas separadas y aviso", async () => {
  const llm = crearProveedorFake({
    escenarios: escenario({ orquestador: [{ __error__: "salida_invalida" }] }),
  });
  const ctx = crearCtx({ llm });
  const { n, avisos } = notificadorDoble();
  const fin = await ejecutarFlujo(inicial(), ctx, grafo(), { notificador: n });
  assertEquals(fin.estado, "ESCALAR");
  assert(fin.motivo?.includes("salida_invalida"));
  assertEquals(llm.llamadas.filter((l) => l.agente === "orquestador").length, 2);
  assertEquals(ctx.filas.map((f) => [f.agente, f.estado]), [
    ["comunicacion_entrada", "OK"],
    ["orquestador", "ERROR"],
    ["orquestador", "ERROR"],
    ["flujo", "ESCALAR"],
  ]);
  assertEquals(avisos[0].trace_id, fin.trace_id);
  assert(fin.respuesta?.includes(fin.trace_id));
});

Deno.test("ejecutor: negativa del modelo → ESCALAR directo, sin reintento", async () => {
  const llm = crearProveedorFake({
    escenarios: escenario({
      orquestador: plan(["inventario"]),
      analista: { __error__: "negativa" },
    }),
  });
  const ctx = crearCtx({ llm, rpc: { inventario: [{ total: 1 }] } });
  const fin = await ejecutarFlujo(inicial(), ctx, grafo());
  assertEquals(fin.estado, "ESCALAR");
  assert(fin.motivo?.includes("negativa"));
  assertEquals(llm.llamadas.filter((l) => l.agente === "analista").length, 1);
});

Deno.test("ejecutor: error inesperado de un nodo → ESCALAR", async () => {
  const g: Grafo = {
    inicio: "comunicacion_entrada",
    nodos: { comunicacion_entrada: () => Promise.reject(new TypeError("bug")) },
    transiciones: { comunicacion_entrada: () => "fin" },
  };
  const fin = await ejecutarFlujo(inicial(), crearCtx(), g);
  assertEquals([fin.estado, fin.motivo], ["ESCALAR", "comunicacion_entrada: error inesperado"]);
});

Deno.test("ejecutor: superar maxPasos en un grafo cíclico → ESCALAR", async () => {
  let ejecuciones = 0;
  const g: Grafo = {
    inicio: "analista",
    nodos: {
      analista: () => {
        ejecuciones++;
        return Promise.resolve({});
      },
    },
    transiciones: { analista: () => "analista" },
  };
  const ctx = crearCtx({ limites: { maxPasos: 4 } });
  const fin = await ejecutarFlujo(inicial(), ctx, g);
  assertEquals([fin.estado, ejecuciones, fin.intentos.analista], ["ESCALAR", 4, 4]);
  assert(fin.motivo?.includes("máximo de 4 pasos"));
});

Deno.test("ejecutor: nodo sin implementación → ESCALAR", async () => {
  const g: Grafo = {
    inicio: "comunicacion_entrada",
    nodos: { comunicacion_entrada: nodoQueDevuelve({ estado: "OK" }) },
    transiciones: { comunicacion_entrada: () => "orquestador" },
  };
  const fin = await ejecutarFlujo(inicial(), crearCtx(), g);
  assertEquals(fin.estado, "ESCALAR");
  assert(fin.motivo?.includes("orquestador"));
});

Deno.test("ejecutor: terminar en OK sin respuesta → ESCALAR (invariante)", async () => {
  const g: Grafo = {
    inicio: "comunicacion_entrada",
    nodos: { comunicacion_entrada: nodoQueDevuelve({ estado: "OK" }) },
    transiciones: { comunicacion_entrada: () => "fin" },
  };
  const fin = await ejecutarFlujo(inicial(), crearCtx(), g);
  assertEquals(fin.estado, "ESCALAR");
});

Deno.test("ejecutor: SIN_DATOS cuando el dominio devuelve 0 filas, sin llamar al analista", async () => {
  const llm = crearProveedorFake({ escenarios: escenario({}) });
  const fin = await ejecutarFlujo(inicial(), crearCtx({ llm, rpc: { inventario: [] } }), grafo());
  assertEquals(fin.estado, "SIN_DATOS");
  assert(fin.respuesta && !/\d/.test(fin.respuesta), "respuesta por defecto sin cifras");
  assert(!llm.llamadas.some((l) => l.agente === "analista"));
});

Deno.test("ejecutor: fallos de bitácora y notificador no rompen el flujo; aviso sin cifras", async () => {
  const llm = crearProveedorFake({
    escenarios: escenario({ orquestador: [{ __error__: "salida_invalida" }] }),
  });
  const { n, avisos } = notificadorDoble(true);
  const fin = await ejecutarFlujo(inicial(), crearCtx({ llm, bitacoraFalla: true }), grafo(), {
    notificador: n,
  });
  assertEquals(fin.estado, "ESCALAR");
  assertEquals(avisos.length, 1);
  assert(!/\d/.test(avisos[0].motivo), avisos[0].motivo);
});

Deno.test("ejecutor: el estado que recibe un nodo está congelado y la entrada no muta", async () => {
  const entrada = inicial();
  let congelado = false;
  const g: Grafo = {
    inicio: "comunicacion_entrada",
    nodos: {
      comunicacion_entrada: (e) => {
        congelado = Object.isFrozen(e);
        return Promise.resolve({ estado: "OK", respuesta: "hola", pregunta: "otra" });
      },
    },
    transiciones: { comunicacion_entrada: () => "fin" },
  };
  const fin = await ejecutarFlujo(entrada, crearCtx(), g);
  assert(congelado);
  assertEquals([fin.pregunta, entrada.respuesta, entrada.intentos], [P, null, {}]);
});
