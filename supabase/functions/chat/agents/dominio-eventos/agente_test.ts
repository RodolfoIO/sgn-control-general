import { assert, assertEquals, assertRejects, assertStringIncludes } from "@std/assert";
import { CATALOGO, describirDominioParaPrompt } from "../../domains/catalogo.ts";
import { crearClienteRpcFake, type ReglaConsulta } from "../../datos/cliente.fake.ts";
import { ErrorProveedor } from "../../providers/types.ts";
import { crearContextoPrueba, estadoPrueba, sobre } from "../comun/contexto_prueba.ts";
import { agenteEventos } from "./agente.ts";
import { PROMPT_DOMINIO_EVENTOS } from "./prompt.ts";

const P = "¿Cuántos eventos internacionales hubo en 2026?";
const SQL_OK = "select count(*) as eventos_internacionales\nfrom agentes.eventos_registros\n" +
  "where es_internacional\n  and fecha_inicio >= date '2026-01-01' and fecha_inicio < date '2027-01-01'";

function preparar(
  pregunta: string,
  respuesta: unknown,
  reglas: ReglaConsulta[] = [{
    dominio: "eventos",
    patron: "eventos_registros",
    filas: [{ eventos_internacionales: 13 }],
  }],
) {
  const base = crearContextoPrueba([{ pregunta, respuestas: { dominio_eventos: respuesta } }]);
  const rpc = crearClienteRpcFake({ reglas });
  return { ...base, rpc, ctx: { ...base.ctx, rpc } };
}

Deno.test("eventos: OK con filas devuelve SQL validado (con LIMIT), vistas del validador y filas", async () => {
  const { ctx, rpc, llamadas } = preparar(
    P,
    sobre("OK", { sql: SQL_OK, vistas: ["agentes.inventada"] }, "Conteo."),
  );
  const r = await agenteEventos(estadoPrueba(P), ctx);
  assertEquals(r.estado, "OK");
  assertEquals(r.dominio, "eventos");
  assertEquals(r.filas, [{ eventos_internacionales: 13 }]);
  assertEquals(r.vistas, ["agentes.eventos_registros"]);
  assertStringIncludes((r.sql ?? "").toLowerCase(), "limit 500");
  assertEquals(rpc.llamadas, [{ dominio: "eventos", sql: r.sql as string }]);
  assertEquals(llamadas[0].agente, "dominio_eventos");
  assertEquals(llamadas[0].claveEscenario, P);
});

Deno.test("eventos: los ejemplos del catálogo (ambas vistas) pasan el validador", async () => {
  for (const e of CATALOGO.eventos.ejemplos) {
    const { ctx, rpc } = preparar(P, sobre("OK", { sql: e.sql, vistas: [] }), [
      { dominio: "eventos", patron: ".*", filas: [{ x: 1 }] },
    ]);
    const r = await agenteEventos(estadoPrueba(P), ctx);
    assertEquals(r.estado, "OK", e.pregunta);
    assertEquals(rpc.llamadas.length, 1);
  }
});

Deno.test("eventos: una consulta sobre solicitudes DAFA declara su vista real", async () => {
  const sql =
    "select estado, count(*) as solicitudes\nfrom agentes.eventos_solicitudes_dafa\ngroup by estado";
  const { ctx } = preparar(P, sobre("OK", { sql, vistas: ["agentes.eventos_registros"] }), [
    { dominio: "eventos", patron: ".*", filas: [{ estado: "EN PROCESO", solicitudes: 14 }] },
  ]);
  const r = await agenteEventos(estadoPrueba(P), ctx);
  assertEquals(r.estado, "OK");
  assertEquals(r.vistas, ["agentes.eventos_solicitudes_dafa"]);
});

Deno.test("eventos: SQL malicioso o de otro dominio se rechaza y nunca llega a la RPC", async () => {
  const maliciosos = [
    "delete from agentes.eventos_registros",
    "update agentes.eventos_registros set cantidad_personas = 0",
    "select * from eventos.registros", // tabla base
    "select * from eventos.solicitudes_dafa", // tabla base con la columna del solicitante
    "select * from rrhh.colaboradores",
    "select 1; drop table eventos.registros",
    "select * from agentes.eventos_registros for update",
    "select * from agentes.inventario_bienes", // vista de otro dominio
    "select * from agentes.ingresos_diarios",
  ];
  for (const sql of maliciosos) {
    const { ctx, rpc } = preparar(P, sobre("OK", { sql, vistas: [] }));
    const r = await agenteEventos(estadoPrueba(P), ctx);
    assertEquals(r.estado, "ESCALAR", sql);
    assertEquals(r.sql, null);
    assertStringIncludes(r.mensaje, "SQL rechazado por el validador");
    assertEquals(rpc.llamadas.length, 0, `no debe llegar a la RPC: ${sql}`);
  }
});

Deno.test("eventos: 0 filas → SIN_DATOS con el SQL ejecutado", async () => {
  const sql = "select nombre_evento, instalacion, fecha_inicio\nfrom agentes.eventos_registros\n" +
    "where region = 'Región Oriente'\norder by fecha_inicio";
  const { ctx, rpc } = preparar(P, sobre("OK", { sql, vistas: [] }), []);
  const r = await agenteEventos(estadoPrueba(P), ctx);
  assertEquals(r.estado, "SIN_DATOS");
  assert(r.sql !== null);
  assertEquals(rpc.llamadas.length, 1);
});

Deno.test("eventos: ErrorConsulta de la RPC → ESCALAR con el tipo, sin filtrar el mensaje", async () => {
  for (const error of ["timeout", "permiso", "no_disponible"] as const) {
    const { ctx } = preparar(P, sobre("OK", { sql: SQL_OK, vistas: [] }), [
      { dominio: "eventos", patron: ".*", error },
    ]);
    const r = await agenteEventos(estadoPrueba(P), ctx);
    assertEquals(r.estado, "ESCALAR", error);
    assertEquals(r.mensaje, `error de la consulta (${error})`);
  }
});

Deno.test("eventos: ErrorProveedor se propaga (el nodo dominios reintenta o escala)", async () => {
  const { ctx, rpc } = preparar(P, { __error__: "salida_invalida" });
  const e = await assertRejects(() => agenteEventos(estadoPrueba(P), ctx), ErrorProveedor);
  assertEquals(e.tipo, "salida_invalida");
  assertEquals(rpc.llamadas.length, 0);
});

Deno.test("eventos: FALTA_INFO del modelo → sin SQL, con faltante y sin llamar a la RPC", async () => {
  const q = "¿Cuándo es el evento?";
  const { ctx, rpc } = preparar(
    q,
    sobre("FALTA_INFO", { sql: "", vistas: [] }, "¿Cuál evento?", "nombre del evento"),
  );
  const r = await agenteEventos(estadoPrueba(q), ctx);
  assertEquals(
    [r.estado, r.sql, r.faltante, r.mensaje],
    ["FALTA_INFO", null, "nombre del evento", "¿Cuál evento?"],
  );
  assertEquals(rpc.llamadas.length, 0);
});

Deno.test("eventos: el prompt de sistema es estable, lleva el catálogo y no pide el solicitante", async () => {
  const base = crearContextoPrueba();
  await agenteEventos(estadoPrueba("¿Cuántos eventos de ajedrez hubo?"), base.ctx);
  await agenteEventos(estadoPrueba("¿Y de natación?"), base.ctx);
  assertEquals(base.llamadas[0].sistema, base.llamadas[1].sistema);
  assertEquals(base.llamadas[0].sistema, agenteEventos.sistema);
  assert(agenteEventos.sistema.startsWith(PROMPT_DOMINIO_EVENTOS));
  assertStringIncludes(agenteEventos.sistema, describirDominioParaPrompt("eventos"));
  assert(
    !/^\s*- solicitante \(/m.test(agenteEventos.sistema),
    "ninguna vista expone al solicitante",
  );
  assert(!agenteEventos.sistema.includes("ajedrez hubo"));
});
