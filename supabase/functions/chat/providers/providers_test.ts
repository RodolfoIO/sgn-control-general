import { assert, assertEquals, assertRejects } from "@std/assert";
import { comunicacionEntradaSchema, ecoSchema, orquestadorSchema } from "../contract.ts";
import { cargarConfig, nombreProveedor } from "../config.ts";
import { crearProveedorFake, type Escenario } from "./fake.ts";
import { type ClienteResponses, crearProveedorOpenAI, type RespuestaParseada } from "./openai.ts";
import { crearProveedor } from "./index.ts";
import { crearProveedorDeepSeek } from "./deepseek.ts";
import { ErrorProveedor, type LlamadaLLM } from "./types.ts";
import type { z } from "zod";

function llamada<T extends z.ZodType>(
  agente: string,
  esquema: T,
  extra: Partial<LlamadaLLM<T>> = {},
): LlamadaLLM<T> {
  return {
    agente,
    modelo: "modelo-prueba",
    esfuerzo: "none",
    sistema: "sistema",
    entrada: "entrada",
    esquema,
    maxTokensSalida: 100,
    ...extra,
  };
}

const sobreOk = (datos: unknown) => ({ estado: "OK", datos, mensaje: "m", faltante: null });

// ---------------------------------------------------------------------------
// Proveedor falso
// ---------------------------------------------------------------------------

Deno.test("fake: sin escenario devuelve una salida genérica que cumple el esquema", async () => {
  const p = crearProveedorFake({ escenarios: [] });
  for (
    const [agente, esquema] of [["eco", ecoSchema], [
      "comunicacion_entrada",
      comunicacionEntradaSchema,
    ], ["orquestador", orquestadorSchema]] as const
  ) {
    const r = await p.generar(llamada(agente, esquema));
    assert(esquema.safeParse(r.salida).success, agente);
  }
  assertEquals(p.llamadas.map((l) => l.agente), ["eco", "comunicacion_entrada", "orquestador"]);
});

Deno.test("fake: eco genérico devuelve la entrada", async () => {
  const r = await crearProveedorFake({ escenarios: [] }).generar(
    llamada("eco", ecoSchema, { entrada: "hola" }),
  );
  assertEquals(r.salida.datos.eco, "hola");
});

Deno.test("fake: encuentra el escenario por pregunta normalizada", async () => {
  const esc: Escenario[] = [{
    pregunta: "¿Cuántos  BIENES hay?",
    respuestas: { orquestador: sobreOk({ dominios: ["eventos"], requiere_analisis: true }) },
  }];
  const r = await crearProveedorFake({ escenarios: esc }).generar(
    llamada("orquestador", orquestadorSchema, { claveEscenario: "  ¿cuántos bienes hay? " }),
  );
  assertEquals(r.salida.datos.dominios, ["eventos"]);
});

Deno.test("fake: una lista de respuestas se consume en orden y repite la última", async () => {
  const esc: Escenario[] = [{
    pregunta: "p",
    respuestas: {
      orquestador: [
        { __error__: "salida_invalida" },
        sobreOk({ dominios: ["ingresos"], requiere_analisis: false }),
      ],
    },
  }];
  const p = crearProveedorFake({ escenarios: esc });
  const l = llamada("orquestador", orquestadorSchema, { claveEscenario: "p" });
  const e = await assertRejects(() => p.generar(l), ErrorProveedor);
  assertEquals(e.tipo, "salida_invalida");
  assertEquals((await p.generar(l)).salida.datos.dominios, ["ingresos"]);
  assertEquals((await p.generar(l)).salida.datos.dominios, ["ingresos"]);
});

Deno.test("fake: una salida del escenario fuera de contrato lanza salida_invalida", async () => {
  const esc: Escenario[] = [{
    pregunta: "p",
    respuestas: { orquestador: sobreOk({ dominios: ["rrhh"], requiere_analisis: false }) },
  }];
  const e = await assertRejects(
    () =>
      crearProveedorFake({ escenarios: esc }).generar(
        llamada("orquestador", orquestadorSchema, { claveEscenario: "p" }),
      ),
    ErrorProveedor,
  );
  assertEquals(e.tipo, "salida_invalida");
});

Deno.test("fake: reporta tokens simulados y respuestaId", async () => {
  const r = await crearProveedorFake({ escenarios: [] }).generar(llamada("eco", ecoSchema));
  assert(r.uso.entrada > 0 && r.uso.salida > 0);
  assertEquals(r.respuestaId, "fake_1");
  assertEquals(r.modelo, "modelo-prueba");
});

Deno.test("fake: respeta demoras_ms del escenario", async () => {
  const esc: Escenario[] = [{ pregunta: "p", respuestas: {}, demoras_ms: { eco: 60 } }];
  const t0 = performance.now();
  await crearProveedorFake({ escenarios: esc }).generar(
    llamada("eco", ecoSchema, { claveEscenario: "p" }),
  );
  assert(performance.now() - t0 >= 55);
});

Deno.test("fake: los escenarios versionados cumplen sus esquemas", async () => {
  const p = crearProveedorFake();
  const r = await p.generar(
    llamada("comunicacion_entrada", comunicacionEntradaSchema, {
      claveEscenario: "¿Cuál es la receta del pepián?",
    }),
  );
  assertEquals(r.salida.datos.en_alcance, false);
});

// ---------------------------------------------------------------------------
// Adaptador OpenAI con cliente doble (sin red)
// ---------------------------------------------------------------------------

function clienteDoble(
  respuesta: Partial<RespuestaParseada> | Error,
): ClienteResponses & { cuerpos: Record<string, unknown>[] } {
  const cuerpos: Record<string, unknown>[] = [];
  return {
    cuerpos,
    responses: {
      parse(cuerpo) {
        cuerpos.push(cuerpo);
        if (respuesta instanceof Error) return Promise.reject(respuesta);
        return Promise.resolve({ id: "resp_1", model: "gpt-x", output_parsed: null, ...respuesta });
      },
    },
  };
}

Deno.test("openai: envía store=false, esfuerzo y límites, y mapea el uso", async () => {
  const c = clienteDoble({
    status: "completed",
    output_parsed: sobreOk({ eco: "x" }),
    usage: {
      input_tokens: 10,
      input_tokens_details: { cached_tokens: 4 },
      output_tokens: 7,
      output_tokens_details: { reasoning_tokens: 2 },
    },
  });
  const r = await crearProveedorOpenAI({ apiKey: "k", cliente: c }).generar(
    llamada("eco", ecoSchema),
  );
  assertEquals(r.uso, { entrada: 10, cache: 4, salida: 7, razonamiento: 2 });
  assertEquals(c.cuerpos[0].store, false);
  assertEquals(c.cuerpos[0].reasoning, { effort: "none" });
  assertEquals(c.cuerpos[0].max_output_tokens, 100);
  assertEquals(c.cuerpos[0].instructions, "sistema");
});

Deno.test("openai: respuesta incompleta → ErrorProveedor incompleta", async () => {
  const c = clienteDoble({
    status: "incomplete",
    incomplete_details: { reason: "max_output_tokens" },
  });
  const e = await assertRejects(
    () => crearProveedorOpenAI({ apiKey: "k", cliente: c }).generar(llamada("eco", ecoSchema)),
    ErrorProveedor,
  );
  assertEquals(e.tipo, "incompleta");
});

Deno.test("openai: negativa del modelo → ErrorProveedor negativa", async () => {
  const c = clienteDoble({
    status: "completed",
    output: [{ type: "message", content: [{ type: "refusal", refusal: "no" }] }],
  });
  const e = await assertRejects(
    () => crearProveedorOpenAI({ apiKey: "k", cliente: c }).generar(llamada("eco", ecoSchema)),
    ErrorProveedor,
  );
  assertEquals(e.tipo, "negativa");
});

Deno.test("openai: salida fuera de contrato → salida_invalida", async () => {
  const c = clienteDoble({ status: "completed", output_parsed: { estado: "QUIZAS" } });
  const e = await assertRejects(
    () => crearProveedorOpenAI({ apiKey: "k", cliente: c }).generar(llamada("eco", ecoSchema)),
    ErrorProveedor,
  );
  assertEquals(e.tipo, "salida_invalida");
});

Deno.test("openai: error HTTP → tipo http sin filtrar la llave", async () => {
  const err = Object.assign(new Error("Incorrect API key provided: sk-secreta"), { status: 401 });
  const c = clienteDoble(err);
  const e = await assertRejects(
    () =>
      crearProveedorOpenAI({ apiKey: "sk-secreta", cliente: c }).generar(llamada("eco", ecoSchema)),
    ErrorProveedor,
  );
  assertEquals(e.tipo, "http");
  assertEquals(e.detalle.status, 401);
  assert(!e.message.includes("sk-secreta"));
});

// ---------------------------------------------------------------------------
// Configuración y fábrica
// ---------------------------------------------------------------------------

Deno.test("config: fake por defecto y sobrescritura de modelo por entorno", () => {
  const env = (m: Record<string, string>) => (k: string) => m[k];
  assertEquals(nombreProveedor(env({})), "fake");
  assertEquals(nombreProveedor(env({ LLM_PROVIDER: "openai" })), "openai");
  const c = cargarConfig(
    env({
      OPENAI_MODEL_DOMINIO: "gpt-6.1-terra",
      OPENAI_EFFORT_ANALISTA: "high",
      OPENAI_EFFORT_ORQUESTADOR: "bogus",
    }),
  );
  assertEquals(c.dominio.modelo, "gpt-6.1-terra");
  assertEquals(c.analista.esfuerzo, "high");
  assertEquals(c.orquestador.esfuerzo, "none");
  assertEquals(c.comunicacion.modelo, "gpt-6-luna");
});

Deno.test("config: comunicacionSalida igual a comunicación por defecto y con variable propia", () => {
  const env = (m: Record<string, string>) => (k: string) => m[k];
  const d = cargarConfig(env({}));
  assertEquals(d.comunicacionSalida, d.comunicacion);
  const c = cargarConfig(env({ OPENAI_MODEL_COMUNICACION_SALIDA: "gpt-6.1-sol" }));
  assertEquals(c.comunicacionSalida.modelo, "gpt-6.1-sol");
  assertEquals(c.comunicacion.modelo, "gpt-6-luna");
});

Deno.test("fábrica: openai sin llave falla; fake no necesita llave", () => {
  assertEquals(crearProveedor(() => undefined).nombre, "fake");
  let fallo = false;
  try {
    crearProveedor((k) => (k === "LLM_PROVIDER" ? "openai" : undefined));
  } catch {
    fallo = true;
  }
  assert(fallo);
});

Deno.test("deepseek: modelo flash no recibe opciones de razonamiento", async () => {
  let cuerpo: Record<string, unknown> | null = null;
  const proveedor = crearProveedorDeepSeek({
    apiKey: "k",
    fetch: async (_input, init) => {
      cuerpo = JSON.parse(String(init?.body));
      return Response.json({
        id: "resp_1",
        model: "deepseek-flash",
        choices: [{ message: { content: JSON.stringify(sobreOk({ en_alcance: true, motivo: "", dominios: [] })) } }],
        usage: { prompt_tokens: 12, completion_tokens: 8 },
      });
    },
  });
  await proveedor.generar(llamada("comunicacion_entrada", comunicacionEntradaSchema, {
    modelo: "deepseek-flash",
    esfuerzo: "none",
  }));
  assert(cuerpo !== null);
  assert(!("thinking" in cuerpo));
  assert(!("reasoning_effort" in cuerpo));
  assertEquals(cuerpo.model, "deepseek-flash");
});
