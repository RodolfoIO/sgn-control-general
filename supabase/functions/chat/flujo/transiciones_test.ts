import { assert, assertEquals } from "@std/assert";
import type { Dominio } from "../contract.ts";
import { agenteFijo, crearCtx, estadoDe, nodoQueDevuelve, nodosFalsos } from "./dobles_prueba.ts";
import {
  conValidacionDePlan,
  crearGrafoAsistente,
  crearTransiciones,
  validarPlan,
} from "./transiciones.ts";
import { estadoInicial, type PlanOrquestador } from "./types.ts";

const T = crearTransiciones({ registrados: ["inventario", "ingresos"] });

Deno.test("estadoInicial: sin verificación (null no cuenta como fallo)", () => {
  const e = estadoInicial({ trace_id: "t", pregunta: "p", historial: [] });
  assertEquals(e.verificacion, null);
  assertEquals(T.verificador!(e), "comunicacion_salida");
});
const plan = (dominios: string[], requiere_analisis = true) =>
  ({ dominios: dominios as Dominio[], requiere_analisis }) as PlanOrquestador;
const fallo = { ok: false, no_encontradas: [999] };

// --- Una prueba por fila de la tabla de 03-agentes-y-contrato.md ---------------------

Deno.test("tabla: comunicacion_entrada no OK → fin (FUERA_DE_ALCANCE, FALTA_INFO, ESCALAR)", () => {
  for (const estado of ["FUERA_DE_ALCANCE", "FALTA_INFO", "ESCALAR"] as const) {
    assertEquals(T.comunicacion_entrada!(estadoDe({ estado })), "fin");
  }
});

Deno.test("tabla: comunicacion_entrada OK → orquestador", () => {
  assertEquals(T.comunicacion_entrada!(estadoDe()), "orquestador");
});

Deno.test("tabla: orquestador con plan vacío, inexistente, sin agente o no OK → fin", () => {
  assertEquals(T.orquestador!(estadoDe({ plan: plan([]) })), "fin");
  assertEquals(T.orquestador!(estadoDe({ plan: null })), "fin");
  assertEquals(T.orquestador!(estadoDe({ plan: plan(["rrhh"]) })), "fin");
  assertEquals(T.orquestador!(estadoDe({ plan: plan(["eventos"]) })), "fin"); // sin agente
  assertEquals(
    T.orquestador!(estadoDe({ estado: "FALTA_INFO", plan: plan(["inventario"]) })),
    "fin",
  );
});

Deno.test("tabla: orquestador con plan válido → dominios", () => {
  assertEquals(T.orquestador!(estadoDe({ plan: plan(["inventario", "ingresos"]) })), "dominios");
});

Deno.test("tabla: dominios con combinado distinto de OK → fin", () => {
  for (const estado of ["SIN_DATOS", "FALTA_INFO", "ESCALAR"] as const) {
    assertEquals(T.dominios!(estadoDe({ estado, plan: plan(["inventario"]) })), "fin");
  }
});

Deno.test("tabla: dominios OK y requiere_analisis → analista", () => {
  assertEquals(T.dominios!(estadoDe({ plan: plan(["inventario"], true) })), "analista");
});

Deno.test("tabla: dominios OK sin análisis → comunicacion_salida", () => {
  assertEquals(T.dominios!(estadoDe({ plan: plan(["inventario"], false) })), "comunicacion_salida");
});

Deno.test("tabla: analista OK → verificador; no OK → fin", () => {
  assertEquals(T.analista!(estadoDe()), "verificador");
  assertEquals(T.analista!(estadoDe({ estado: "SIN_DATOS" })), "fin");
});

Deno.test("tabla: verificador sin fallo → comunicacion_salida", () => {
  assertEquals(T.verificador!(estadoDe({ intentos: { analista: 1 } })), "comunicacion_salida");
  assertEquals(
    T.verificador!(
      estadoDe({ motivo: "otro motivo", verificacion: { ok: true, no_encontradas: [] } }),
    ),
    "comunicacion_salida",
  );
});

Deno.test("tabla: verificador con fallo e intentos.analista < 2 → analista (único ciclo)", () => {
  assertEquals(
    T.verificador!(estadoDe({ verificacion: fallo, intentos: { analista: 1 } })),
    "analista",
  );
});

Deno.test("tabla: verificador con fallo tras regenerar → fin", () => {
  assertEquals(T.verificador!(estadoDe({ verificacion: fallo, intentos: { analista: 2 } })), "fin");
});

Deno.test("tabla: el límite del ciclo sale de limites.maxIntentosAnalista", () => {
  const t3 = crearTransiciones({ registrados: [], limites: { maxIntentosAnalista: 3 } });
  assertEquals(
    t3.verificador!(estadoDe({ verificacion: fallo, intentos: { analista: 2 } })),
    "analista",
  );
});

Deno.test("tabla: comunicacion_salida → fin", () => {
  assertEquals(T.comunicacion_salida!(estadoDe()), "fin");
});

// --- Validación del plan ---------------------------------------------------------------

Deno.test("validarPlan: casos del catálogo cerrado", () => {
  const reg: Dominio[] = ["inventario", "ingresos"];
  assertEquals(validarPlan(null, reg), {
    ok: false,
    estado: "ESCALAR",
    motivo: "el orquestador no devolvió plan",
  });
  assertEquals(validarPlan(plan([]), reg), {
    ok: false,
    estado: "FALTA_INFO",
    motivo: "plan vacío",
  });
  const fuera = validarPlan(plan(["inventario", "rrhh"]), reg);
  assert(!fuera.ok && fuera.estado === "ESCALAR" && fuera.motivo.includes("rrhh"));
  const sin = validarPlan(plan(["eventos"]), reg);
  assert(!sin.ok && sin.estado === "ESCALAR" && sin.motivo.includes("sin agente"));
  assertEquals(validarPlan(plan(["inventario", "inventario"]), reg), {
    ok: true,
    plan: plan(["inventario"]),
  });
});

Deno.test("conValidacionDePlan: plan vacío → FALTA_INFO con faltante y respuesta", async () => {
  const nodo = conValidacionDePlan(nodoQueDevuelve({ estado: "OK", plan: plan([]) }), [
    "inventario",
  ]);
  const p = await nodo(estadoDe(), crearCtx());
  assertEquals(p.estado, "FALTA_INFO");
  assert(p.faltante && p.respuesta);
});

Deno.test("conValidacionDePlan: dominio inexistente → ESCALAR sin respuesta", async () => {
  const nodo = conValidacionDePlan(nodoQueDevuelve({ estado: "OK", plan: plan(["rrhh"]) }), [
    "inventario",
  ]);
  const p = await nodo(estadoDe(), crearCtx());
  assertEquals([p.estado, p.respuesta], ["ESCALAR", null]);
  assert(p.motivo?.includes("rrhh"));
});

Deno.test("conValidacionDePlan: deja pasar estados no OK y deduplica el plan válido", async () => {
  const noOk = conValidacionDePlan(nodoQueDevuelve({ estado: "FALTA_INFO", plan: null }), []);
  assertEquals((await noOk(estadoDe(), crearCtx())).estado, "FALTA_INFO");
  const dup = conValidacionDePlan(
    nodoQueDevuelve({ estado: "OK", plan: plan(["inventario", "inventario"]) }),
    ["inventario"],
  );
  assertEquals((await dup(estadoDe(), crearCtx())).plan?.dominios, ["inventario"]);
});

Deno.test("crearGrafoAsistente: arranca en comunicacion_entrada con todos los nodos", () => {
  const g = crearGrafoAsistente({
    nodos: nodosFalsos,
    agentesDominio: { inventario: agenteFijo("inventario") },
  });
  assertEquals(g.inicio, "comunicacion_entrada");
  for (
    const n of [
      "comunicacion_entrada",
      "orquestador",
      "dominios",
      "analista",
      "verificador",
      "comunicacion_salida",
    ] as const
  ) {
    assert(g.nodos[n] && g.transiciones[n], n);
  }
  // solo inventario está registrado: un plan con ingresos no pasa la transición
  assertEquals(g.transiciones.orquestador!(estadoDe({ plan: plan(["ingresos"]) })), "fin");
});
