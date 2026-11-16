import { assert, assertEquals, assertRejects, assertStringIncludes } from "@std/assert";
import { ErrorProveedor } from "../../providers/types.ts";
import { crearContextoPrueba, estadoPrueba, sobre } from "../comun/contexto_prueba.ts";
import { AGENTE_ORQUESTADOR, orquestador, SISTEMA_ORQUESTADOR } from "./nodo.ts";

const escenario = (pregunta: string, respuesta: unknown) => ({
  pregunta,
  respuestas: { [AGENTE_ORQUESTADOR]: respuesta },
});

Deno.test("orquestador: OK → plan y estado OK, sin respuesta", async () => {
  const p = "¿Cuántos bienes tiene el Estadio San Marcos?";
  const { ctx } = crearContextoPrueba([
    escenario(p, sobre("OK", { dominios: ["inventario"], requiere_analisis: false })),
  ]);
  assertEquals(await orquestador(estadoPrueba(p), ctx), {
    estado: "OK",
    plan: { dominios: ["inventario"], requiere_analisis: false },
    faltante: null,
  });
});

Deno.test("orquestador: entre dominios conserva todos los dominios del plan", async () => {
  const p = "¿Ingresos y eventos del Estadio San Marcos en junio?";
  const { ctx } = crearContextoPrueba([
    escenario(p, sobre("OK", { dominios: ["ingresos", "eventos"], requiere_analisis: true })),
  ]);
  const r = await orquestador(estadoPrueba(p), ctx);
  assertEquals(r.plan, { dominios: ["ingresos", "eventos"], requiere_analisis: true });
});

Deno.test("orquestador: FALTA_INFO con plan vacío → faltante y respuesta", async () => {
  const p = "Resumen del Estadio Petén";
  const { ctx } = crearContextoPrueba([
    escenario(
      p,
      sobre(
        "FALTA_INFO",
        { dominios: [], requiere_analisis: false },
        "¿Qué le interesa?",
        "inventario, ingresos o eventos",
      ),
    ),
  ]);
  assertEquals(await orquestador(estadoPrueba(p), ctx), {
    estado: "FALTA_INFO",
    plan: { dominios: [], requiere_analisis: false },
    faltante: "inventario, ingresos o eventos",
    respuesta: "¿Qué le interesa?",
    motivo: "orquestador:FALTA_INFO",
  });
});

Deno.test("orquestador: ESCALAR → respuesta con el mensaje", async () => {
  const p = "asdf qwer";
  const { ctx } = crearContextoPrueba([
    escenario(p, sobre("ESCALAR", { dominios: [], requiere_analisis: false }, "No entiendo.")),
  ]);
  const r = await orquestador(estadoPrueba(p), ctx);
  assertEquals(r.estado, "ESCALAR");
  assertEquals(r.respuesta, "No entiendo.");
});

Deno.test("orquestador: un dominio fuera del catálogo no pasa el esquema", async () => {
  const p = "¿Cuántos colaboradores hay?";
  const { ctx } = crearContextoPrueba([
    escenario(p, sobre("OK", { dominios: ["rrhh"], requiere_analisis: false })),
  ]);
  const e = await assertRejects(() => orquestador(estadoPrueba(p), ctx), ErrorProveedor);
  assertEquals(e.tipo, "salida_invalida");
});

Deno.test("orquestador: pasa agente, claveEscenario y config del orquestador", async () => {
  const p = "¿Cuántos eventos hubo?";
  const { ctx, llamadas } = crearContextoPrueba();
  await orquestador(estadoPrueba(p), ctx);
  const l = llamadas[0];
  assertEquals(l.agente, "orquestador");
  assertEquals(l.claveEscenario, p);
  assertEquals(l.modelo, ctx.config.orquestador.modelo);
  assertEquals(l.esfuerzo, ctx.config.orquestador.esfuerzo);
  assertEquals(l.maxTokensSalida, ctx.config.orquestador.maxTokensSalida);
  assertStringIncludes(l.entrada, p);
});

Deno.test("orquestador: prompt de sistema estable, con catálogo y sin la pregunta", async () => {
  const p1 = "¿Cuántos eventos hubo en 2026?";
  const p2 = "¿Cuántos bienes hay en la Región Norte?";
  const { ctx, llamadas } = crearContextoPrueba();
  await orquestador(estadoPrueba(p1), ctx);
  await orquestador(estadoPrueba(p2, { historial: [{ rol: "usuario", texto: "x" }] }), ctx);
  assertEquals(llamadas[0].sistema, llamadas[1].sistema);
  assertEquals(llamadas[0].sistema, SISTEMA_ORQUESTADOR);
  assert(!llamadas[0].sistema.includes(p1));
  assert(!llamadas[1].sistema.includes(p2));
  // El catálogo va al final del prompt de sistema y menciona los 3 dominios.
  assertStringIncludes(SISTEMA_ORQUESTADOR, "## Catálogo de dominios");
  for (const d of ["inventario", "ingresos", "eventos"]) {
    assertStringIncludes(SISTEMA_ORQUESTADOR, `### ${d}`);
  }
  assert(!/\bselect\b/i.test(SISTEMA_ORQUESTADOR), "el orquestador no recibe SQL");
});

Deno.test("orquestador: ErrorProveedor se propaga", async () => {
  const p = "¿Cuántos eventos hubo?";
  const { ctx } = crearContextoPrueba([escenario(p, { __error__: "timeout" })]);
  const e = await assertRejects(() => orquestador(estadoPrueba(p), ctx), ErrorProveedor);
  assertEquals(e.tipo, "timeout");
});
