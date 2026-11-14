import { assert, assertEquals } from "@std/assert";
import type { Dominio, EstadoAgente } from "../contract.ts";
import { agenteFalso, agenteFijo, crearCtx, estadoDe, sobre } from "../flujo/dobles_prueba.ts";
import type { ResultadoDominio } from "../flujo/types.ts";
import { combinarResultados, crearNodoDominios } from "./dominios.ts";

const r = (dominio: Dominio, estado: EstadoAgente, filas = 1, faltante: string | null = null) =>
  ({
    dominio,
    estado,
    sql: null,
    vistas: [],
    filas: Array.from({ length: filas }, (_, i) => ({ i })),
    mensaje: `msg ${dominio}`,
    faltante,
  }) satisfies ResultadoDominio;

const conPlan = (dominios: Dominio[]) =>
  estadoDe({ pregunta: "q", plan: { dominios, requiere_analisis: true } });

// --- Regla de combinación (pura) ---------------------------------------------------------

Deno.test("combinar: algún ESCALAR → ESCALAR aunque haya OK y FALTA_INFO", () => {
  const c = combinarResultados([
    r("inventario", "OK"),
    r("ingresos", "FALTA_INFO"),
    r("eventos", "ESCALAR"),
  ]);
  assertEquals(c.estado, "ESCALAR");
  assert(c.motivo?.includes("eventos"));
});

Deno.test("combinar: sin ESCALAR, algún FALTA_INFO → FALTA_INFO con faltantes unidos", () => {
  const c = combinarResultados([
    r("inventario", "OK"),
    r("ingresos", "FALTA_INFO", 0, "mes"),
    r("eventos", "FALTA_INFO", 0, "región"),
  ]);
  assertEquals([c.estado, c.faltante], ["FALTA_INFO", "mes; región"]);
});

Deno.test("combinar: todos SIN_DATOS → SIN_DATOS", () => {
  const c = combinarResultados([r("inventario", "SIN_DATOS", 0), r("ingresos", "SIN_DATOS", 0)]);
  assertEquals(c.estado, "SIN_DATOS");
});

Deno.test("combinar: OK con 0 filas cuenta como SIN_DATOS", () => {
  assertEquals(combinarResultados([r("inventario", "OK", 0)]).estado, "SIN_DATOS");
});

Deno.test("combinar: al menos un OK → OK parcial e indica los dominios sin datos", () => {
  const c = combinarResultados([r("inventario", "OK", 3), r("eventos", "OK", 0)]);
  assertEquals([c.estado, c.conDatos, c.sinDatos], ["OK", ["inventario"], ["eventos"]]);
});

Deno.test("combinar: lista vacía → ESCALAR", () => {
  assertEquals(combinarResultados([]).estado, "ESCALAR");
});

// --- Nodo dominios aislado con ContextoNodo falso ----------------------------------------

Deno.test("dominios: 2 dominios de 150 y 200 ms tardan cerca de 200, no 350", async () => {
  const nodo = crearNodoDominios({
    inventario: agenteFijo("inventario", {}, 150),
    ingresos: agenteFijo("ingresos", {}, 200),
  });
  const t0 = performance.now();
  const p = await nodo(conPlan(["inventario", "ingresos"]), crearCtx());
  const ms = performance.now() - t0;
  assertEquals(p.estado, "OK");
  assert(ms >= 195 && ms < 320, `tardó ${ms} ms`);
});

Deno.test("dominios: paralelismo también con proveedor fake con demoras", async () => {
  const ctx = crearCtx({
    escenarios: [{
      pregunta: "q",
      respuestas: {},
      demoras_ms: { dominio_inventario: 150, dominio_ingresos: 200 },
    }],
    rpc: { inventario: [{ total: 1 }], ingresos: [{ total: 2 }] },
  });
  const nodo = crearNodoDominios({
    inventario: agenteFalso("inventario"),
    ingresos: agenteFalso("ingresos"),
  });
  const t0 = performance.now();
  await nodo(conPlan(["inventario", "ingresos"]), ctx);
  assert(performance.now() - t0 < 320);
});

Deno.test("dominios: una fila de bitácora por dominio con herramientas y sus tokens", async () => {
  const ctx = crearCtx({ rpc: { inventario: [{ a: 1 }, { a: 2 }], ingresos: [{ b: 1 }] } });
  const nodo = crearNodoDominios({
    inventario: agenteFalso("inventario"),
    ingresos: agenteFalso("ingresos"),
  });
  await nodo(conPlan(["inventario", "ingresos"]), ctx);
  const porAgente = Object.fromEntries(ctx.filas.map((f) => [f.agente, f]));
  assertEquals(Object.keys(porAgente).sort(), ["dominio_ingresos", "dominio_inventario"]);
  const inv = porAgente.dominio_inventario;
  assertEquals((inv.herramientas as { filas: number }).filas, 2);
  assert((inv.herramientas as { sql: string }).sql.startsWith("select"));
  assertEquals([inv.proveedor, inv.estado], ["fake", "OK"]);
  assert((inv.tokens_entrada ?? 0) > 0);
});

Deno.test("dominios: un dominio que lanza no tumba a los demás y cuenta como ESCALAR", async () => {
  const ctx = crearCtx({
    escenarios: [{ pregunta: "q", respuestas: { dominio_ingresos: { __error__: "negativa" } } }],
    rpc: { inventario: [{ a: 1 }] },
  });
  const nodo = crearNodoDominios({
    inventario: agenteFalso("inventario"),
    ingresos: agenteFalso("ingresos"),
  });
  const p = await nodo(conPlan(["inventario", "ingresos"]), ctx);
  assertEquals(p.estado, "ESCALAR");
  assertEquals(p.resultados?.map((x) => x.estado), ["OK", "ESCALAR"]);
  assertEquals(ctx.filas.find((f) => f.agente === "dominio_ingresos")?.estado, "ERROR");
  assertEquals(ctx.filas.find((f) => f.agente === "dominio_inventario")?.estado, "OK");
});

Deno.test("dominios: salida inválida se reintenta una vez (dos filas) y luego sigue", async () => {
  const ctx = crearCtx({
    escenarios: [{
      pregunta: "q",
      respuestas: {
        dominio_inventario: [
          { __error__: "salida_invalida" },
          sobre({ sql: "select 1", vistas: [] }),
        ],
      },
    }],
    rpc: { inventario: [{ a: 1 }] },
  });
  const p = await crearNodoDominios({ inventario: agenteFalso("inventario") })(
    conPlan(["inventario"]),
    ctx,
  );
  assertEquals(p.estado, "OK");
  assertEquals(ctx.filas.map((f) => f.estado), ["ERROR", "OK"]);
});

Deno.test("dominios: un dominio sin agente nunca se invoca y escala", async () => {
  let llamado = false;
  const nodo = crearNodoDominios({
    inventario: () => {
      llamado = true;
      return agenteFijo("inventario")(conPlan([]), crearCtx());
    },
  });
  const p = await nodo(conPlan(["eventos"]), crearCtx());
  assertEquals([p.estado, llamado], ["ESCALAR", false]);
});

Deno.test("dominios: OK con 0 filas → SIN_DATOS; FALTA_INFO lleva respuesta y faltante", async () => {
  const sin = await crearNodoDominios({ inventario: agenteFijo("inventario", { filas: [] }) })(
    conPlan(["inventario"]),
    crearCtx(),
  );
  assertEquals([sin.estado, sin.resultados?.[0].estado], ["SIN_DATOS", "SIN_DATOS"]);
  const falta = await crearNodoDominios({
    inventario: agenteFijo("inventario", {
      estado: "FALTA_INFO",
      filas: [],
      faltante: "mes",
      mensaje: "¿De qué mes?",
    }),
  })(conPlan(["inventario"]), crearCtx());
  assertEquals([falta.estado, falta.faltante, falta.respuesta], [
    "FALTA_INFO",
    "mes",
    "¿De qué mes?",
  ]);
});

Deno.test("dominios: sin plan → ESCALAR; dominios duplicados se ejecutan una vez", async () => {
  assertEquals((await crearNodoDominios({})(estadoDe(), crearCtx())).estado, "ESCALAR");
  let n = 0;
  const nodo = crearNodoDominios({
    inventario: (e, c) => {
      n++;
      return agenteFijo("inventario")(e, c);
    },
  });
  await nodo(conPlan(["inventario", "inventario"]), crearCtx());
  assertEquals(n, 1);
});
