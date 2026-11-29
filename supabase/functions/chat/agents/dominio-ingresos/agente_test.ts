import { assert, assertEquals, assertRejects, assertStringIncludes } from "@std/assert";
import { CATALOGO, describirDominioParaPrompt } from "../../domains/catalogo.ts";
import { crearClienteRpcFake, type ReglaConsulta } from "../../datos/cliente.fake.ts";
import { ErrorProveedor } from "../../providers/types.ts";
import { crearContextoPrueba, estadoPrueba, sobre } from "../comun/contexto_prueba.ts";
import { agenteIngresos } from "./agente.ts";
import { PROMPT_DOMINIO_INGRESOS } from "./prompt.ts";

const P = "¿Cuántas personas ingresaron a las instalaciones en 2026?";
const SQL_OK = "select sum(total) as total_personas\nfrom agentes.ingresos_mensuales\n" +
  "where anio = 2026";

function preparar(
  pregunta: string,
  respuesta: unknown,
  reglas: ReglaConsulta[] = [{
    dominio: "ingresos",
    patron: "ingresos_mensuales",
    filas: [{ total_personas: 1332847 }],
  }],
) {
  const base = crearContextoPrueba([{ pregunta, respuestas: { dominio_ingresos: respuesta } }]);
  const rpc = crearClienteRpcFake({ reglas });
  return { ...base, rpc, ctx: { ...base.ctx, rpc } };
}

Deno.test("ingresos: OK con filas devuelve SQL validado (con LIMIT), vistas del validador y filas", async () => {
  const { ctx, rpc, llamadas } = preparar(
    P,
    sobre("OK", { sql: SQL_OK, vistas: ["agentes.inventada"] }, "Suma de personas."),
  );
  const r = await agenteIngresos(estadoPrueba(P), ctx);
  assertEquals(r.estado, "OK");
  assertEquals(r.dominio, "ingresos");
  assertEquals(r.filas, [{ total_personas: 1332847 }]);
  assertEquals(r.vistas, ["agentes.ingresos_mensuales"]);
  assertStringIncludes((r.sql ?? "").toLowerCase(), "limit 500");
  assertEquals(rpc.llamadas, [{ dominio: "ingresos", sql: r.sql as string }]);
  assertEquals(llamadas[0].agente, "dominio_ingresos");
  assertEquals(llamadas[0].claveEscenario, P);
});

Deno.test("ingresos: los ejemplos del catálogo (con left join a la vista común) pasan el validador", async () => {
  for (const e of CATALOGO.ingresos.ejemplos) {
    const { ctx, rpc } = preparar(P, sobre("OK", { sql: e.sql, vistas: [] }), [
      { dominio: "ingresos", patron: ".*", filas: [{ x: 1 }] },
    ]);
    const r = await agenteIngresos(estadoPrueba(P), ctx);
    assertEquals(r.estado, "OK", e.pregunta);
    assertEquals(rpc.llamadas.length, 1);
  }
});

Deno.test("ingresos: SQL malicioso o de otro dominio se rechaza y nunca llega a la RPC", async () => {
  const maliciosos = [
    "delete from agentes.ingresos_diarios",
    "update agentes.ingresos_diarios set hombres = 0",
    "select * from ingresos.ingresos_diarios", // tabla base
    "select * from rrhh.colaboradores",
    "select 1; drop table ingresos.ingresos_diarios",
    "select * from agentes.ingresos_diarios for update",
    "select * from agentes.inventario_bienes", // vista de otro dominio
    "select * from agentes.eventos_registros",
  ];
  for (const sql of maliciosos) {
    const { ctx, rpc } = preparar(P, sobre("OK", { sql, vistas: [] }));
    const r = await agenteIngresos(estadoPrueba(P), ctx);
    assertEquals(r.estado, "ESCALAR", sql);
    assertEquals(r.sql, null);
    assertEquals(r.filas, []);
    assertStringIncludes(r.mensaje, "SQL rechazado por el validador");
    assertEquals(rpc.llamadas.length, 0, `no debe llegar a la RPC: ${sql}`);
  }
});

Deno.test("ingresos: 0 filas (instalación sin registros en el periodo) → SIN_DATOS con el SQL ejecutado", async () => {
  const sql = "select fecha, total\nfrom agentes.ingresos_diarios\n" +
    "where instalacion = 'Estadio San Marcos'\n" +
    "  and fecha >= date '2026-06-01' and fecha < date '2026-07-01'\norder by fecha";
  const { ctx, rpc } = preparar(P, sobre("OK", { sql, vistas: [] }), []);
  const r = await agenteIngresos(estadoPrueba(P), ctx);
  assertEquals(r.estado, "SIN_DATOS");
  assertEquals(r.filas, []);
  assert(r.sql !== null);
  assertEquals(rpc.llamadas.length, 1);
});

Deno.test("ingresos: ErrorConsulta de la RPC → ESCALAR con el tipo (p. ej. sin permiso a ingresos)", async () => {
  for (const error of ["timeout", "permiso", "sql_invalido"] as const) {
    const { ctx } = preparar(P, sobre("OK", { sql: SQL_OK, vistas: [] }), [
      { dominio: "ingresos", patron: ".*", error },
    ]);
    const r = await agenteIngresos(estadoPrueba(P), ctx);
    assertEquals(r.estado, "ESCALAR", error);
    assertEquals(r.mensaje, `error de la consulta (${error})`);
  }
});

Deno.test("ingresos: ErrorProveedor se propaga (el nodo dominios reintenta o escala)", async () => {
  const { ctx, rpc } = preparar(P, { __error__: "salida_invalida" });
  const e = await assertRejects(() => agenteIngresos(estadoPrueba(P), ctx), ErrorProveedor);
  assertEquals(e.tipo, "salida_invalida");
  assertEquals(rpc.llamadas.length, 0);
});

Deno.test("ingresos: FALTA_INFO del modelo → sin SQL, con faltante y sin llamar a la RPC", async () => {
  const q = "¿Cuántas personas ingresaron en esa fecha?";
  const { ctx, rpc } = preparar(
    q,
    sobre("FALTA_INFO", { sql: "", vistas: [] }, "¿Qué fecha?", "fecha e instalación"),
  );
  const r = await agenteIngresos(estadoPrueba(q), ctx);
  assertEquals(
    [r.estado, r.sql, r.faltante, r.mensaje],
    ["FALTA_INFO", null, "fecha e instalación", "¿Qué fecha?"],
  );
  assertEquals(rpc.llamadas.length, 0);
});

Deno.test("ingresos: ESCALAR del modelo pasa tal cual y aunque traiga SQL no se ejecuta", async () => {
  const { ctx, rpc } = preparar(P, sobre("ESCALAR", { sql: SQL_OK, vistas: [] }, "pide dinero"));
  const r = await agenteIngresos(estadoPrueba(P), ctx);
  assertEquals([r.estado, r.sql], ["ESCALAR", null]);
  assertEquals(rpc.llamadas.length, 0);
});

Deno.test("ingresos: el prompt de sistema es estable, lleva el catálogo y aclara que ingresos son personas", async () => {
  const base = crearContextoPrueba();
  await agenteIngresos(estadoPrueba("¿Cuántas mujeres ingresaron en mayo?"), base.ctx);
  await agenteIngresos(estadoPrueba("¿Y en junio?"), base.ctx);
  assertEquals(base.llamadas[0].sistema, base.llamadas[1].sistema);
  assertEquals(base.llamadas[0].sistema, agenteIngresos.sistema);
  assert(agenteIngresos.sistema.startsWith(PROMPT_DOMINIO_INGRESOS));
  assertStringIncludes(agenteIngresos.sistema, describirDominioParaPrompt("ingresos"));
  assertStringIncludes(PROMPT_DOMINIO_INGRESOS, "nunca dinero");
  assert(!agenteIngresos.sistema.includes("mujeres ingresaron"));
});
