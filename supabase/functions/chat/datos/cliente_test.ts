// Pruebas del cliente real de la RPC (con `fetch` doble, sin red) y del cliente falso.

import { assert, assertEquals, assertRejects } from "@std/assert";
import type { Dominio } from "../contract.ts";
import { crearClienteRpc, RPC_CONSULTA } from "./cliente.rpc.ts";
import { crearClienteRpcFake, crearClienteRpcFakeDe, FIXTURES } from "./cliente.fake.ts";
import { clasificarError, ErrorConsulta, type TipoErrorConsulta } from "./errores.ts";

const URL_BASE = "http://gateway.test:8000";
const ANON = "anon-de-prueba";
const JWT = "jwt-del-usuario";

interface PeticionVista {
  url: URL;
  metodo: string;
  authorization: string | null;
  apikey: string | null;
  cuerpo: unknown;
}

function fetchDoble(responder: () => Response | Promise<Response>) {
  const peticiones: PeticionVista[] = [];
  const f: typeof fetch = async (entrada, init) => {
    const req = entrada instanceof Request ? entrada : null;
    const headers = new Headers(init?.headers ?? req?.headers);
    peticiones.push({
      url: new URL(req ? req.url : String(entrada)),
      metodo: init?.method ?? req?.method ?? "GET",
      authorization: headers.get("Authorization"),
      apikey: headers.get("apikey"),
      cuerpo: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return await responder();
  };
  return { f, peticiones };
}

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const cliente = (f: typeof fetch, timeoutMs?: number) =>
  crearClienteRpc({ url: URL_BASE, anonKey: ANON, jwt: JWT, fetch: f, timeoutMs });

// ---------------------------------------------------------------------------
// Cliente real
// ---------------------------------------------------------------------------

Deno.test("rpc real: llama a agentes_ejecutar_consulta con el JWT del usuario", async () => {
  const { f, peticiones } = fetchDoble(() => json([{ total: 800 }]));
  const filas = await cliente(f).ejecutar("inventario", "select count(*) as total from x");
  assertEquals(filas, [{ total: 800 }]);
  assertEquals(peticiones.length, 1);
  const p = peticiones[0];
  assertEquals(p.metodo, "POST");
  assertEquals(p.url.pathname, `/rest/v1/rpc/${RPC_CONSULTA}`);
  assertEquals(p.authorization, `Bearer ${JWT}`);
  assertEquals(p.apikey, ANON);
  assertEquals(p.cuerpo, { dominio: "inventario", sql: "select count(*) as total from x" });
});

Deno.test("rpc real: cero filas es un arreglo vacío, no un error", async () => {
  const { f } = fetchDoble(() => json([]));
  assertEquals(await cliente(f).ejecutar("eventos", "select 1"), []);
});

Deno.test("rpc real: retorno que no es arreglo de filas → respuesta_invalida", async () => {
  for (const cuerpo of [{ total: 1 }, [1, 2], null]) {
    const { f } = fetchDoble(() => json(cuerpo));
    const e = await assertRejects(
      () => cliente(f).ejecutar("inventario", "select 1"),
      ErrorConsulta,
    );
    assertEquals(e.tipo, "respuesta_invalida", JSON.stringify(cuerpo));
  }
});

Deno.test("rpc real: dominio fuera del catálogo se rechaza sin llamar a la red", async () => {
  const { f, peticiones } = fetchDoble(() => json([]));
  const e = await assertRejects(
    () => cliente(f).ejecutar("rrhh" as Dominio, "select * from rrhh.colaboradores"),
    ErrorConsulta,
  );
  assertEquals(e.tipo, "dominio_invalido");
  assertEquals(peticiones.length, 0);
});

const casosError: [string, number, { code: string; message: string }, TipoErrorConsulta][] = [
  [
    "timeout",
    500,
    { code: "57014", message: "canceling statement due to statement timeout" },
    "timeout",
  ],
  ["permiso", 403, { code: "42501", message: "permission denied for view bienes" }, "permiso"],
  ["sintaxis", 400, { code: "42601", message: 'syntax error at or near "selec"' }, "sql_invalido"],
  [
    "escritura",
    400,
    { code: "25006", message: "cannot execute UPDATE in a read-only transaction" },
    "sql_invalido",
  ],
  ["validador", 400, { code: "P0001", message: "SQL rechazado" }, "sql_invalido"],
  ["sin rpc", 404, { code: "PGRST202", message: "Could not find the function" }, "no_disponible"],
  ["jwt vencido", 401, { code: "PGRST303", message: "JWT expired" }, "permiso"],
  ["otro", 500, { code: "XX000", message: "internal error" }, "desconocido"],
];

for (const [nombre, status, cuerpo, tipo] of casosError) {
  Deno.test(`rpc real: error ${nombre} → ${tipo}`, async () => {
    const { f } = fetchDoble(() => json({ ...cuerpo, details: null, hint: null }, status));
    const e = await assertRejects(
      () => cliente(f).ejecutar("inventario", "select 1"),
      ErrorConsulta,
    );
    assertEquals(e.tipo, tipo);
    assertEquals(e.detalle.status, status);
  });
}

Deno.test("rpc real: falla de red → red", async () => {
  const { f } = fetchDoble(() => Promise.reject(new TypeError("fetch failed")));
  const e = await assertRejects(() => cliente(f).ejecutar("inventario", "select 1"), ErrorConsulta);
  assertEquals(e.tipo, "red");
});

Deno.test("rpc real: tiempo máximo del cliente → timeout", async () => {
  const f: typeof fetch = (_entrada, init) =>
    new Promise((_ok, falla) => {
      const senal = init?.signal;
      senal?.addEventListener("abort", () => falla(senal.reason), { once: true });
    });
  const e = await assertRejects(
    () => cliente(f, 10).ejecutar("inventario", "select 1"),
    ErrorConsulta,
  );
  assertEquals(e.tipo, "timeout");
});

Deno.test("clasificarError: mensajes sin código", () => {
  assertEquals(clasificarError({ message: "AbortError: signal timed out" }), "timeout");
  assertEquals(clasificarError({ message: "TypeError: Failed to fetch" }), "red");
  assertEquals(clasificarError({ code: "", message: "x" }, 403), "permiso");
  assertEquals(clasificarError({}), "desconocido");
});

// ---------------------------------------------------------------------------
// Cliente falso
// ---------------------------------------------------------------------------

Deno.test("rpc fake: regla por SQL exacto (normalizado) y por patrón", async () => {
  const c = crearClienteRpcFake({
    reglas: [
      { dominio: "inventario", sql: "SELECT  count(*) FROM agentes.bienes", filas: [{ n: 3 }] },
      { dominio: "eventos", patron: "from agentes\\.eventos", filas: [{ n: 7 }] },
    ],
  });
  assertEquals(await c.ejecutar("inventario", "select count(*) from agentes.bienes"), [{ n: 3 }]);
  assertEquals(await c.ejecutar("eventos", "SELECT * FROM agentes.EVENTOS limit 5"), [{ n: 7 }]);
  // Mismo SQL, otro dominio: no coincide.
  assertEquals(await c.ejecutar("ingresos", "select count(*) from agentes.bienes"), []);
  assertEquals(c.llamadas.length, 3);
});

Deno.test("rpc fake: simula cero filas y errores", async () => {
  const c = crearClienteRpcFake({
    reglas: [
      { dominio: "ingresos", patron: "junio", filas: [] },
      { dominio: "ingresos", patron: "lento", error: "timeout" },
    ],
  });
  assertEquals(await c.ejecutar("ingresos", "... junio ..."), []);
  const e = await assertRejects(() => c.ejecutar("ingresos", "lento"), ErrorConsulta);
  assertEquals(e.tipo, "timeout");
});

Deno.test("rpc fake: sinCoincidencia = error", async () => {
  const c = crearClienteRpcFake({ sinCoincidencia: "error" });
  const e = await assertRejects(() => c.ejecutar("inventario", "select 1"), ErrorConsulta);
  assertEquals(e.tipo, "sql_invalido");
});

Deno.test("rpc fake: las filas devueltas son copias (no alteran la regla)", async () => {
  const c = crearClienteRpcFake({
    reglas: [{ dominio: "inventario", patron: ".", filas: [{ n: 1 }] }],
  });
  const filas = await c.ejecutar("inventario", "x");
  filas[0].n = 99;
  assertEquals(await c.ejecutar("inventario", "x"), [{ n: 1 }]);
});

Deno.test("fixtures: cifras del seed por usuario (supabase/seed.sql)", async () => {
  const bienes = "select count(*) as total from agentes.bienes";
  const total = async (u: keyof typeof FIXTURES, d: Dominio, sql: string) =>
    (await crearClienteRpcFakeDe(u).ejecutar(d, sql))[0]?.total;
  assertEquals(await total("admin", "inventario", bienes), 800);
  assertEquals(await total("region", "inventario", bienes), 282);
  assertEquals(await total("inventario", "inventario", bienes), 143);
  assertEquals(await total("sinasistente", "inventario", bienes), undefined);
  assertEquals(
    await total("admin", "inventario", "select count(*) as total from agentes.vales"),
    149,
  );
  assertEquals(
    await total("admin", "ingresos", "select count(*) as total from agentes.ingresos_diarios"),
    4715,
  );
  assertEquals(
    await total("region", "eventos", "select count(*) as total from agentes.eventos"),
    70,
  );
});

Deno.test("fixtures: huecos intencionales y permisos del seed", async () => {
  const admin = crearClienteRpcFakeDe("admin");
  assertEquals(
    await admin.ejecutar(
      "ingresos",
      "select sum(monto) from agentes.ingresos_diarios where instalacion = 'Estadio San Marcos' and mes = '2026-06'",
    ),
    [],
  );
  assertEquals(
    await admin.ejecutar("eventos", "select * from agentes.eventos where region = 'Oriente'"),
    [],
  );
  // Sin alcance sobre ingresos/eventos la RLS de las vistas devuelve cero filas (no un error).
  assertEquals(await crearClienteRpcFakeDe("inventario").ejecutar("ingresos", "select 1"), []);
  assertEquals(await crearClienteRpcFakeDe("inventario").ejecutar("eventos", "select 1"), []);
  for (const fx of Object.values(FIXTURES)) assert(fx.reglas.length > 0, fx.usuario);
});

Deno.test("clasificarError: P0001 de la RPC real se distingue por el prefijo del mensaje (F4-A3)", () => {
  const p = (message: string) => clasificarError({ code: "P0001", message }, 400);
  assertEquals(p("DOMINIO_INVALIDO: pruebas"), "dominio_invalido");
  assertEquals(p("TIMEOUT_NO_CONFIGURADO: falta statement_timeout"), "timeout_no_configurado");
  assertEquals(p("SQL_RECHAZADO: solo SELECT"), "sql_invalido");
  assertEquals(p("otro mensaje"), "sql_invalido", "sin prefijo conserva la clasificación anterior");
  // Un prefijo en otro SQLSTATE no cambia nada; 0A000 (CTE que escribe) es SQL rechazado.
  assertEquals(clasificarError({ code: "42501", message: "DOMINIO_INVALIDO: x" }), "permiso");
  assertEquals(clasificarError({ code: "0A000", message: "WITH que escribe" }), "sql_invalido");
});

Deno.test("rpc real: DOMINIO_INVALIDO y TIMEOUT_NO_CONFIGURADO llegan como tipos propios", async () => {
  for (
    const [mensaje, tipo] of [
      ["DOMINIO_INVALIDO: x", "dominio_invalido"],
      ["TIMEOUT_NO_CONFIGURADO: x", "timeout_no_configurado"],
      ["SQL_RECHAZADO: x", "sql_invalido"],
    ] as const
  ) {
    const { f } = fetchDoble(() => json({ code: "P0001", message: mensaje }, 400));
    const e = await assertRejects(
      () => cliente(f).ejecutar("inventario", "select 1"),
      ErrorConsulta,
    );
    assertEquals(e.tipo, tipo, mensaje);
  }
});

Deno.test("clasificarError: P0001 SIN_PERMISO se clasifica como permiso (D-025)", () => {
  assertEquals(
    clasificarError({
      code: "P0001",
      message: "SIN_PERMISO: la persona no tiene el permiso de página asistente",
    }),
    "permiso",
  );
});
