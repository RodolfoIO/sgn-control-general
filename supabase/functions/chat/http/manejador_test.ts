import { assert, assertEquals, assertFalse } from "@std/assert";
import { bitacoraEjecucionSchema, chatResponseSchema, errorChatSchema } from "../contract.ts";
import type { ErrorChat, RegistroEjecucion } from "../contract.ts";
import { CONFIG_POR_DEFECTO } from "../config.ts";
import { crearProveedorFake } from "../providers/fake.ts";
import { crearVerificadorJwtFake, crearVerificadorPermisoFake } from "../auth/permiso.fake.ts";
import { crearRegistradorMemoria } from "../bitacora/memoria.ts";
import { crearNotificadorFake } from "../notificaciones/fake.ts";
import { ejecutarFlujo } from "../flujo/ejecutor.ts";
import { GRAFO_ECO } from "../flujo/grafo-eco.ts";
import type { ClienteRPC, EjecutarFlujo, Grafo, Registrador } from "../flujo/types.ts";
import { crearEncabezadosCors, crearEncabezadosCorsPorPeticion } from "./cors.ts";
import { crearManejador, type DependenciasManejador, extraerBearer } from "./manejador.ts";

const TRACE = "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b";
const ADMIN = { usuario_id: "00000000-0000-4000-8000-000000000001", email: "admin@sgn.test" };
const SIN = { usuario_id: "00000000-0000-4000-8000-000000000004", email: "sin@sgn.test" };

const rpcNula: ClienteRPC = { ejecutar: () => Promise.resolve([]) };

function armar(extra: Partial<DependenciasManejador> = {}) {
  const bitacora = crearRegistradorMemoria();
  const llm = crearProveedorFake();
  const permiso = crearVerificadorPermisoFake([ADMIN.usuario_id]);
  const errores: unknown[] = [];
  const manejador = crearManejador({
    verificarJwt: crearVerificadorJwtFake({ "token-admin": ADMIN, "token-sin": SIN }),
    verificarPermiso: permiso.verificar,
    crearContexto: () => ({ llm, rpc: rpcNula, bitacora, config: CONFIG_POR_DEFECTO }),
    ejecutar: ejecutarFlujo,
    grafo: GRAFO_ECO,
    registrarError: (_m, d) => errores.push(d),
    ...extra,
  });
  return { manejador, bitacora, llm, permiso, errores };
}

function post(cuerpo: unknown, token: string | null = "token-admin"): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return new Request("http://localhost/chat", {
    method: "POST",
    headers,
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });
}

async function errorDe(r: Response): Promise<ErrorChat> {
  return errorChatSchema.parse(await r.json());
}

Deno.test("manejador: OPTIONS responde 204 con CORS", async () => {
  const { manejador } = armar();
  const r = await manejador(new Request("http://localhost/chat", { method: "OPTIONS" }));
  assertEquals(r.status, 204);
  assertEquals(r.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173");
  assertEquals(
    r.headers.get("Access-Control-Allow-Headers"),
    "authorization, x-client-info, apikey, content-type",
  );
});

Deno.test("manejador: CORS refleja solo orígenes permitidos y deja pasar el sitio publicado", async () => {
  const { manejador } = armar({ cors: crearEncabezadosCorsPorPeticion(undefined) });
  const preflight = await manejador(new Request("http://localhost/chat", {
    method: "OPTIONS",
    headers: { Origin: "https://sgn-control-general.netlify.app" },
  }));
  assertEquals(preflight.headers.get("Access-Control-Allow-Origin"), "https://sgn-control-general.netlify.app");

  const noPermitido = await manejador(new Request("http://localhost/chat", {
    method: "OPTIONS",
    headers: { Origin: "https://sitio-ajeno.example" },
  }));
  assertEquals(noPermitido.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173");
});

Deno.test("manejador: el origen CORS se configura", async () => {
  const { manejador } = armar({ cors: crearEncabezadosCors("https://sgn.example") });
  const r = await manejador(
    post({ trace_id: TRACE, pregunta: "eco: hola asistente", historial: [] }),
  );
  assertEquals(r.headers.get("Access-Control-Allow-Origin"), "https://sgn.example");
  await r.body?.cancel();
});

Deno.test("manejador: GET responde 405", async () => {
  const { manejador } = armar();
  const r = await manejador(new Request("http://localhost/chat"));
  assertEquals(r.status, 405);
  assertEquals((await errorDe(r)).error, "METODO_NO_PERMITIDO");
});

Deno.test("manejador: sin Authorization responde 401", async () => {
  const { manejador, bitacora } = armar();
  const r = await manejador(post({ trace_id: TRACE, pregunta: "hola", historial: [] }, null));
  assertEquals(r.status, 401);
  assertEquals((await errorDe(r)).error, "NO_AUTENTICADO");
  assertEquals(bitacora.filas.length, 0);
});

Deno.test("manejador: token inválido o encabezado mal formado responde 401", async () => {
  const { manejador } = armar();
  for (const token of ["token-falso", "con espacio"]) {
    const r = await manejador(post({ trace_id: TRACE, pregunta: "hola", historial: [] }, token));
    assertEquals(r.status, 401, token);
    await r.body?.cancel();
  }
});

Deno.test("manejador: la autenticación se evalúa antes que el cuerpo", async () => {
  const { manejador } = armar();
  const r = await manejador(post("{no es json", null));
  assertEquals(r.status, 401);
  await r.body?.cancel();
});

Deno.test("manejador: sin permiso asistente responde 403 y no ejecuta el flujo", async () => {
  const { manejador, llm, permiso } = armar();
  const r = await manejador(
    post({ trace_id: TRACE, pregunta: "eco: hola", historial: [] }, "token-sin"),
  );
  assertEquals(r.status, 403);
  assertEquals((await errorDe(r)).error, "SIN_PERMISO");
  assertEquals(llm.llamadas.length, 0);
  assertEquals(permiso.consultas, [{ jwt: "token-sin", usuario_id: SIN.usuario_id }]);
});

Deno.test("manejador: cuerpo inválido responde 400 con ErrorChat", async () => {
  const { manejador, llm } = armar();
  const casos: unknown[] = [
    "{no es json",
    { pregunta: "hola", historial: [] },
    { trace_id: "no-es-uuid", pregunta: "hola", historial: [] },
    { trace_id: TRACE, pregunta: "   ", historial: [] },
    { trace_id: TRACE, pregunta: "x".repeat(1001), historial: [] },
    { trace_id: TRACE, pregunta: "hola", historial: [{ rol: "sistema", texto: "x" }] },
    // Contrato congelado (F2-T1): historial obligatorio y sin campos extra.
    { trace_id: TRACE, pregunta: "hola" },
    { trace_id: TRACE, pregunta: "hola", historial: [], extra: true },
    // Límites del manejador (LIMITES_PETICION).
    {
      trace_id: TRACE,
      pregunta: "hola",
      historial: Array.from({ length: 21 }, () => ({ rol: "usuario", texto: "x" })),
    },
    { trace_id: TRACE, pregunta: "hola", historial: [{ rol: "usuario", texto: "x".repeat(4001) }] },
  ];
  for (const cuerpo of casos) {
    const r = await manejador(post(cuerpo));
    assertEquals(r.status, 400, JSON.stringify(cuerpo).slice(0, 40));
    const e = await errorDe(r);
    assertEquals(e.error, "PETICION_INVALIDA");
  }
  assertEquals(llm.llamadas.length, 0);
});

Deno.test("manejador: eco devuelve 200 con una ChatResponse válida", async () => {
  let t = 1000;
  const { manejador, llm } = armar({ reloj: () => (t += 21) });
  const r = await manejador(
    post({ trace_id: TRACE, pregunta: "eco: hola asistente", historial: [] }),
  );
  assertEquals(r.status, 200);
  assertEquals(r.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173");
  const cuerpo = chatResponseSchema.parse(await r.json());
  assertEquals(cuerpo, {
    trace_id: TRACE,
    estado: "OK",
    respuesta: "eco: hola asistente",
    faltante: null,
    consultas: [],
    duracion_ms: 21,
  });
  assertEquals(llm.llamadas.map((l) => l.agente), ["eco"]);
});

Deno.test("manejador: una fila de bitácora por ejecución, con tokens simulados", async () => {
  const { manejador, bitacora } = armar();
  const r = await manejador(
    post({ trace_id: TRACE, pregunta: "eco: hola asistente", historial: [] }),
  );
  assertEquals(r.status, 200);
  await r.body?.cancel();
  assertEquals(bitacora.filas.length, 1);
  // Los nodos producen la fila sin usuario_id; lo completa el registrador RPC.
  const fila = bitacoraEjecucionSchema.omit({ usuario_id: true }).parse(bitacora.filas[0]);
  assertEquals(fila.trace_id, TRACE);
  assertEquals(fila.agente, "eco");
  assertEquals(fila.proveedor, "fake");
  assertEquals(fila.estado, "OK");
  assertEquals(fila.modelo, CONFIG_POR_DEFECTO.comunicacion.modelo);
  // El ejecutor real guarda como entrada el resumen JSON del estado (sin historial ni
  // filas crudas), no la pregunta suelta: la prueba original era del ejecutor temporal.
  assert(fila.entrada?.includes('"pregunta":"eco: hola asistente"'));
  assert(fila.salida?.includes("eco: hola asistente"));
  assert((fila.tokens_entrada ?? 0) > 0, "tokens de entrada");
  assert((fila.tokens_salida ?? 0) > 0, "tokens de salida");
  assertEquals(fila.tokens_cache, 0);
  assert(fila.respuesta_id?.startsWith("fake_"));
  assert(fila.fin !== null && fila.fin >= fila.inicio);
});

Deno.test("manejador: la bitácora enmascara datos sensibles aunque el registrador no lo haga", async () => {
  // Registrador "crudo" que NO enmascara: el envoltorio del manejador debe hacerlo.
  const filas: RegistroEjecucion[] = [];
  const crudo: Registrador = { registrar: (f) => Promise.resolve(void filas.push(f)) };
  const llm = crearProveedorFake();
  const { manejador } = armar({
    crearContexto: () => ({ llm, rpc: rpcNula, bitacora: crudo, config: CONFIG_POR_DEFECTO }),
  });
  const r = await manejador(
    post({ trace_id: TRACE, pregunta: "eco: escribe a ana@cdag.gt o al 5555-1234", historial: [] }),
  );
  assertEquals(r.status, 200);
  await r.body?.cancel();
  assertEquals(filas.length, 1);
  assert(filas[0].entrada?.includes("eco: escribe a [CORREO] o al [TELEFONO]"));
  for (const campo of [filas[0].entrada, filas[0].salida]) {
    assertFalse(campo?.includes("ana@cdag.gt"));
    assertFalse(campo?.includes("5555-1234"));
  }
});

Deno.test("manejador: error del proveedor termina en ESCALAR (200) y avisa", async () => {
  const notificador = crearNotificadorFake();
  const bitacora = crearRegistradorMemoria();
  const llm = crearProveedorFake({
    escenarios: [{ pregunta: "eco: falla", respuestas: { eco: { __error__: "negativa" } } }],
  });
  const { manejador } = armar({
    crearContexto: () => ({ llm, rpc: rpcNula, bitacora, config: CONFIG_POR_DEFECTO }),
    notificador,
  });
  const r = await manejador(post({ trace_id: TRACE, pregunta: "eco: falla", historial: [] }));
  assertEquals(r.status, 200);
  const cuerpo = chatResponseSchema.parse(await r.json());
  assertEquals(cuerpo.estado, "ESCALAR");
  assert(cuerpo.respuesta.length > 0);
  // El ejecutor real escribe la fila ERROR del nodo y además una fila "flujo" ESCALAR
  // con el motivo del corte (sin el texto del modelo).
  assertEquals(bitacora.filas.map((f) => [f.agente, f.estado]), [
    ["eco", "ERROR"],
    ["flujo", "ESCALAR"],
  ]);
  assertEquals(notificador.avisos.length, 1);
  assertEquals(notificador.avisos[0].trace_id, TRACE);
});

Deno.test("manejador: error inesperado responde 500 sin filtrar el mensaje interno", async () => {
  const secreto = "conexión a db:5432 rechazada para postgres";
  const ejecutar: EjecutarFlujo = () => Promise.reject(new Error(secreto));
  const { manejador, errores } = armar({ ejecutar });
  const r = await manejador(post({ trace_id: TRACE, pregunta: "eco: hola", historial: [] }));
  assertEquals(r.status, 500);
  const texto = await r.text();
  assertFalse(texto.includes("db:5432"));
  const e = errorChatSchema.parse(JSON.parse(texto));
  assertEquals(e.error, "ERROR_INTERNO");
  assertEquals(e.trace_id, TRACE);
  assertEquals(errores.length, 1);
});

Deno.test("manejador: un fallo del verificador de JWT responde 500, no 401", async () => {
  const { manejador } = armar({ verificarJwt: () => Promise.reject(new Error("GoTrue caído")) });
  const r = await manejador(post({ trace_id: TRACE, pregunta: "hola", historial: [] }));
  assertEquals(r.status, 500);
  assertEquals((await errorDe(r)).trace_id, null);
});

// Comportamiento del ejecutor real (flujo/ejecutor.ts): cualquier excepción de un nodo,
// sea `ErrorProveedor` o no, corta el flujo con ESCALAR controlado (motivo
// "<nodo>: error inesperado", sin el mensaje interno), escribe la fila ERROR del nodo y
// la fila "flujo" ESCALAR, y avisa. Es preferible a un 500: el usuario recibe una
// respuesta de negocio con su referencia y el caso queda escalado a una persona. El 500
// queda para fallos FUERA del flujo (ver las pruebas de JWT y de `ejecutar` que rechaza).
Deno.test("manejador: un nodo que no es del proveedor y lanza termina en ESCALAR (200) sin filtrar el error", async () => {
  const bitacora = crearRegistradorMemoria();
  const notificador = crearNotificadorFake();
  const grafo: Grafo = {
    inicio: "eco",
    nodos: { eco: () => Promise.reject(new Error("fallo interno del nodo")) },
    transiciones: { eco: () => "fin" },
  };
  const { manejador } = armar({
    grafo,
    crearContexto: () => ({
      llm: crearProveedorFake(),
      rpc: rpcNula,
      bitacora,
      config: CONFIG_POR_DEFECTO,
    }),
    notificador,
  });
  const r = await manejador(post({ trace_id: TRACE, pregunta: "eco: hola", historial: [] }));
  assertEquals(r.status, 200);
  const texto = await r.text();
  assertFalse(texto.includes("fallo interno"));
  const cuerpo = chatResponseSchema.parse(JSON.parse(texto));
  assertEquals(cuerpo.estado, "ESCALAR");
  assert(cuerpo.respuesta.includes(TRACE), "la respuesta lleva la referencia");
  assertEquals(bitacora.filas.map((f) => [f.agente, f.estado, f.proveedor]), [
    ["eco", "ERROR", "ninguno"],
    ["flujo", "ESCALAR", "ninguno"],
  ]);
  assertFalse(bitacora.filas[1].salida?.includes("fallo interno"));
  assertEquals(notificador.avisos, [{ trace_id: TRACE, motivo: "eco: error inesperado" }]);
});

Deno.test("manejador: una respuesta que no cumple el contrato no sale (500)", async () => {
  const ejecutar: EjecutarFlujo = (inicial) =>
    Promise.resolve({ ...inicial, trace_id: "no-uuid", respuesta: "x" });
  const { manejador } = armar({ ejecutar });
  const r = await manejador(post({ trace_id: TRACE, pregunta: "eco: hola", historial: [] }));
  assertEquals(r.status, 500);
  await r.body?.cancel();
});

Deno.test("manejador: consultas se arman desde resultados (dominio, sql, número de filas)", async () => {
  const ejecutar: EjecutarFlujo = (inicial) =>
    Promise.resolve({
      ...inicial,
      respuesta: "Hay 800 bienes.",
      resultados: [
        {
          dominio: "inventario",
          estado: "OK",
          sql: "select count(*) from agentes.bienes",
          vistas: ["agentes.bienes"],
          filas: [{ total: 800 }],
          mensaje: "",
          faltante: null,
        },
        {
          dominio: "eventos",
          estado: "FALTA_INFO",
          sql: null,
          vistas: [],
          filas: [],
          mensaje: "",
          faltante: "fecha",
        },
      ],
    });
  const { manejador } = armar({ ejecutar });
  const r = await manejador(post({ trace_id: TRACE, pregunta: "¿cuántos bienes?", historial: [] }));
  const cuerpo = chatResponseSchema.parse(await r.json());
  assertEquals(cuerpo.consultas, [
    { dominio: "inventario", sql: "select count(*) from agentes.bienes", filas: 1 },
  ]);
});

Deno.test("extraerBearer: acepta solo 'Bearer <token>'", () => {
  assertEquals(extraerBearer("Bearer abc.def"), "abc.def");
  assertEquals(extraerBearer("bearer abc"), "abc");
  assertEquals(extraerBearer("Basic abc"), null);
  assertEquals(extraerBearer("Bearer"), null);
  assertEquals(extraerBearer("Bearer a b"), null);
  assertEquals(extraerBearer(null), null);
});
