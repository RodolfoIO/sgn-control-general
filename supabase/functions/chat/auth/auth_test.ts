// Pruebas de los verificadores reales con un `fetch` doble (sin red).

import { assert, assertEquals, assertRejects } from "@std/assert";
import { crearVerificadorJwt } from "./jwt.ts";
import { crearVerificadorPermiso, modoPermiso } from "./permiso.ts";

const URL_BASE = "http://gateway.test:8000";
const ANON = "anon-de-prueba";
const USUARIO = "00000000-0000-4000-8000-000000000002";

type Ruta = (url: URL, init: RequestInit | undefined) => Response;

function fetchDoble(ruta: Ruta) {
  const peticiones: { url: URL; authorization: string | null }[] = [];
  const f: typeof fetch = (entrada, init) => {
    const req = entrada instanceof Request ? entrada : null;
    const url = new URL(req ? req.url : String(entrada));
    const headers = new Headers(init?.headers ?? req?.headers);
    peticiones.push({ url, authorization: headers.get("Authorization") });
    return Promise.resolve(ruta(url, init));
  };
  return { f, peticiones };
}

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });

Deno.test("jwt: token válido devuelve usuario_id y email", async () => {
  const { f, peticiones } = fetchDoble((url) => {
    assertEquals(url.pathname, "/auth/v1/user");
    return json({ id: USUARIO, email: "region@sgn.test", aud: "authenticated" });
  });
  const verificar = crearVerificadorJwt({ url: URL_BASE, anonKey: ANON, fetch: f });
  assertEquals(await verificar("tok-1"), { usuario_id: USUARIO, email: "region@sgn.test" });
  assertEquals(peticiones[0].authorization, "Bearer tok-1");
});

Deno.test("jwt: token rechazado por GoTrue devuelve null", async () => {
  const { f } = fetchDoble(() =>
    json({ code: 403, error_code: "bad_jwt", msg: "invalid JWT" }, 403)
  );
  const verificar = crearVerificadorJwt({ url: URL_BASE, anonKey: ANON, fetch: f });
  assertEquals(await verificar("tok-malo"), null);
});

Deno.test("jwt: GoTrue con error 5xx lanza (el manejador responde 500)", async () => {
  const { f } = fetchDoble(() => json({ msg: "boom" }, 500));
  const verificar = crearVerificadorJwt({ url: URL_BASE, anonKey: ANON, fetch: f });
  await assertRejects(() => verificar("tok-1"));
});

Deno.test("permiso: modo por defecto es estricto (F2-A2 ya crea la página asistente)", () => {
  assertEquals(modoPermiso(undefined), "estricto");
  assertEquals(modoPermiso("otro"), "estricto");
  assertEquals(modoPermiso("permitir_autenticados"), "permitir_autenticados");
  assertEquals(modoPermiso("estricto"), "estricto");
});

Deno.test("permiso: permitir_autenticados no consulta la base", async () => {
  const { f, peticiones } = fetchDoble(() => json([]));
  const verificar = crearVerificadorPermiso({
    url: URL_BASE,
    anonKey: ANON,
    modo: "permitir_autenticados",
    fetch: f,
  });
  assert(await verificar("jwt", USUARIO));
  assertEquals(peticiones.length, 0);
});

function permisoEstricto(perfil: unknown[], acceso: unknown[]) {
  const doble = fetchDoble((url) => {
    if (url.pathname === "/rest/v1/vw_perfil") return json(perfil);
    if (url.pathname === "/rest/v1/vw_acceso_paginas") return json(acceso);
    return json({ message: "no encontrado" }, 404);
  });
  const verificar = crearVerificadorPermiso({
    url: URL_BASE,
    anonKey: ANON,
    modo: "estricto",
    fetch: doble.f,
  });
  return { verificar, peticiones: doble.peticiones };
}

Deno.test("permiso estricto: rol heroe pasa sin consultar acceso_paginas", async () => {
  const { verificar, peticiones } = permisoEstricto(
    [{ rol: " Heroe ", area: "Administración" }],
    [],
  );
  assert(await verificar("jwt-u", USUARIO));
  assertEquals(peticiones.map((p) => p.url.pathname), ["/rest/v1/vw_perfil"]);
  assertEquals(peticiones[0].authorization, "Bearer jwt-u");
  assertEquals(peticiones[0].url.searchParams.get("user_id"), `eq.${USUARIO}`);
});

Deno.test("permiso estricto: con permiso_ver en la página asistente pasa", async () => {
  const { verificar, peticiones } = permisoEstricto(
    [{ rol: "director regional", area: "Dirección Regional" }],
    [{ permiso_ver: true }],
  );
  assert(await verificar("jwt-u", USUARIO));
  const acceso = peticiones[1].url.searchParams;
  assertEquals(acceso.get("pagina"), "eq.asistente");
  assertEquals(acceso.get("rol"), "eq.director regional");
  assertEquals(acceso.get("area"), "eq.Dirección Regional");
  assertEquals(acceso.get("permiso_ver"), "eq.true");
  assertEquals(peticiones[1].authorization, "Bearer jwt-u");
});

Deno.test("permiso estricto: sin fila de acceso, sin perfil o sin área no pasa", async () => {
  assertEquals(
    await permisoEstricto([{ rol: "tecnico", area: "Operaciones" }], []).verificar("j", USUARIO),
    false,
  );
  assertEquals(await permisoEstricto([], []).verificar("j", USUARIO), false);
  assertEquals(
    await permisoEstricto([{ rol: "tecnico", area: null }], [{ permiso_ver: true }]).verificar(
      "j",
      USUARIO,
    ),
    false,
  );
});

Deno.test("permiso estricto: error de la base lanza (500), no responde 403", async () => {
  const { f } = fetchDoble(() => json({ message: "permission denied", code: "42501" }, 401));
  const verificar = crearVerificadorPermiso({
    url: URL_BASE,
    anonKey: ANON,
    modo: "estricto",
    fetch: f,
  });
  await assertRejects(() => verificar("jwt", USUARIO));
});
