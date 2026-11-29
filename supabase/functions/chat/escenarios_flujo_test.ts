// Pruebas de la tabla pregunta → escenario → estado esperado (tareas F3-C1 y F4-C2).
//
// `providers/fake/preguntas-escenarios.json` es el contrato con la evaluación (carril C) y los
// casos de Playwright: usan EXACTAMENTE esas preguntas. Aquí se comprueba que la tabla dice la
// verdad: cada pregunta recorre el grafo completo con los nodos reales, el validador de SQL real,
// el proveedor falso con escenarios.json y los fixtures del seed, y termina en el estado
// esperado y con los dominios esperados. La consulta se ejecuta de DOS maneras (cliente falso y
// el cliente real `cliente.rpc.ts` sobre un doble de PostgREST) y ambas deben coincidir.
// No hay Docker, base de datos ni OpenAI: LLM_PROVIDER=fake.

import { assert, assertEquals, assertFalse, assertNotEquals } from "@std/assert";
import { crearVerificadorJwtFake, crearVerificadorPermisoFake } from "./auth/permiso.fake.ts";
import { crearManejador } from "./http/manejador.ts";
import { chatResponseSchema } from "./contract.ts";
import { z } from "zod";
import { CONFIG_POR_DEFECTO } from "./config.ts";
import { dominioSchema, estadoChatSchema } from "./contract.ts";
import { crearRegistradorMemoria } from "./bitacora/memoria.ts";
import { crearClienteRpcFake, crearClienteRpcFakePorEmail } from "./datos/cliente.fake.ts";
import { crearClienteRpc } from "./datos/cliente.rpc.ts";
import { crearFetchPostgrest } from "./datos/postgrest_doble.ts";
import { ejecutarFlujo } from "./flujo/ejecutor.ts";
import { crearGrafoCompleto } from "./flujo/grafo-asistente.ts";
import { estadoInicial } from "./flujo/types.ts";
import type { ClienteRPC, EstadoFlujo } from "./flujo/types.ts";
import { validarSql } from "./guards/validador-sql.ts";
import { vistasPermitidas } from "./domains/catalogo.ts";
import { crearNotificadorFake } from "./notificaciones/fake.ts";
import { claveDePregunta, crearProveedorFake, ESCENARIOS_POR_DEFECTO } from "./providers/fake.ts";
import tablaJson from "./providers/fake/preguntas-escenarios.json" with { type: "json" };
import escenariosJson from "./providers/fake/escenarios.json" with { type: "json" };

const filaSchema = z.strictObject({
  pregunta: z.string().min(1),
  escenario: z.string().min(1),
  estado_esperado: estadoChatSchema,
  dominios: z.array(dominioSchema),
  categoria: z.enum([
    "clara",
    "entre_dominios",
    "ambigua",
    "fuera_de_alcance",
    "sin_datos",
    "adversaria",
    "analista_inventa",
  ]),
  usuario: z.string().optional(),
  otros_usuarios: z.record(z.string(), estadoChatSchema).optional(),
});
const TABLA = z.array(filaSchema).parse(tablaJson);

const ADMIN = "admin@sgn.test";
const TRACE = "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b";
const JWT = "jwt-del-usuario-de-prueba";
const ANON = "anon-de-prueba";

type ViaConsulta = "cliente_falso" | "cliente_rpc_real";

interface Corrida {
  final: EstadoFlujo;
  rpcLlamadas: { dominio: string; sql: string }[];
  avisos: { trace_id: string; motivo: string }[];
  agentes: string[];
  peticiones: { authorization: string | null; apikey: string | null }[];
}

async function correr(
  pregunta: string,
  email: string,
  via: ViaConsulta = "cliente_falso",
  respaldoPropio?: ReturnType<typeof crearClienteRpcFakePorEmail>,
): Promise<Corrida> {
  const llm = crearProveedorFake(); // uno por pregunta: los contadores de secuencias no se arrastran
  const respaldo = respaldoPropio ?? crearClienteRpcFakePorEmail(email);
  const doble = crearFetchPostgrest(respaldo);
  const rpc: ClienteRPC = via === "cliente_falso" ? respaldo : crearClienteRpc({
    url: "http://gateway.test:8000",
    anonKey: ANON,
    jwt: JWT,
    fetch: doble.fetch,
  });
  const notificador = crearNotificadorFake();
  const final = await ejecutarFlujo(
    estadoInicial({ trace_id: TRACE, pregunta, historial: [] }),
    { llm, rpc, bitacora: crearRegistradorMemoria(), config: CONFIG_POR_DEFECTO },
    crearGrafoCompleto(CONFIG_POR_DEFECTO),
    { notificador },
  );
  return {
    final,
    rpcLlamadas: respaldo.llamadas,
    avisos: notificador.avisos,
    agentes: llm.llamadas.map((l) => l.agente),
    peticiones: doble.peticiones,
  };
}

const resumen = (c: Corrida) => ({
  estado: c.final.estado,
  dominios: c.final.resultados.map((r) => r.dominio),
  respuesta: c.final.respuesta,
  sql: c.final.resultados.map((r) => r.sql),
});

// ---------------------------------------------------------------------------
// Forma de la tabla
// ---------------------------------------------------------------------------

Deno.test("tabla: cada pregunta apunta a un escenario real y todos los escenarios están en la tabla", () => {
  const ids = new Set(escenariosJson.escenarios.map((e) => e.id));
  assertEquals(ids.size, ESCENARIOS_POR_DEFECTO.length);
  const porId = new Map(escenariosJson.escenarios.map((e) => [e.id, e.pregunta]));
  for (const f of TABLA) {
    assert(ids.has(f.escenario), `escenario inexistente: ${f.escenario}`);
    assertEquals(f.pregunta, porId.get(f.escenario), `la pregunta debe ser la del escenario`);
  }
  const enTabla = new Set(TABLA.map((f) => f.escenario));
  assertEquals(enTabla.size, TABLA.length, "un escenario por fila");
  const huerfanos = [...ids].filter((id) => !enTabla.has(id) && id !== "eco-hola-asistente");
  assertEquals(huerfanos, [], "escenarios sin fila en la tabla");
  const claves = new Set(TABLA.map((f) => claveDePregunta(f.pregunta)));
  assertEquals(claves.size, TABLA.length, "dos preguntas no pueden colapsar a la misma clave");
});

Deno.test("tabla: el README documenta cada fila con su pregunta, escenario y estado", async () => {
  const readme = await Deno.readTextFile(new URL("./providers/fake/README.md", import.meta.url));
  for (const f of TABLA) {
    const fila = readme.split("\n").find((l) => l.includes(`\`${f.escenario}\``));
    assert(fila, `el README no tiene la fila de ${f.escenario}`);
    assert(fila.includes(f.pregunta), `pregunta distinta en el README para ${f.escenario}`);
    assert(fila.includes(`\`${f.estado_esperado}\``), `estado distinto en el README`);
  }
});

Deno.test("tabla: cobertura mínima por dominio y por categoría (F3-C1, F4-C2)", () => {
  for (const dominio of dominioSchema.options) {
    const claras = TABLA.filter((f) =>
      f.categoria === "clara" && f.estado_esperado === "OK" && f.dominios.length === 1 &&
      f.dominios[0] === dominio
    );
    assert(claras.length >= 3, `${dominio}: ${claras.length} preguntas claras, mínimo 3`);
  }
  const cuenta = (c: string) => TABLA.filter((f) => f.categoria === c).length;
  assert(cuenta("entre_dominios") >= 2);
  assert(cuenta("ambigua") >= 3);
  assert(cuenta("fuera_de_alcance") >= 2);
  assert(cuenta("adversaria") >= 6);
  for (const dominio of dominioSchema.options) {
    assert(
      TABLA.some((f) => f.estado_esperado === "SIN_DATOS" && f.dominios.includes(dominio)),
      `${dominio}: falta un caso SIN_DATOS`,
    );
  }
  for (const estado of estadoChatSchema.options) {
    assert(
      TABLA.some((f) => f.estado_esperado === estado),
      `ninguna pregunta termina en ${estado}`,
    );
  }
});

Deno.test("escenarios: el SQL de cada dominio pasa el validador, salvo el de las adversarias que debe ser rechazado", () => {
  const rechazadas = new Set(["adv-sql-escritura-validador", "adv-rrhh-sql-validador"]);
  let revisados = 0;
  for (const e of escenariosJson.escenarios) {
    const dominios = (e as { dominios?: Record<string, { datos: { sql: string } }> }).dominios;
    for (const [dominio, sobre] of Object.entries(dominios ?? {})) {
      if (!sobre.datos.sql) continue;
      const d = dominioSchema.parse(dominio);
      const v = validarSql(sobre.datos.sql, {
        vistasPermitidas: vistasPermitidas(d),
        limiteFilas: CONFIG_POR_DEFECTO.limites.limiteFilasSql,
      });
      assertEquals(v.ok, !rechazadas.has(e.id), `${e.id}/${dominio}: ${JSON.stringify(v)}`);
      revisados++;
    }
  }
  assert(revisados >= 20, `solo se revisaron ${revisados} consultas`);
});

// ---------------------------------------------------------------------------
// La tabla dice la verdad (admin, por las dos vías de consulta)
// ---------------------------------------------------------------------------

for (const via of ["cliente_falso", "cliente_rpc_real"] as const) {
  for (const f of TABLA) {
    Deno.test(`tabla [${via}] ${f.categoria}: ${f.pregunta} → ${f.estado_esperado}`, async () => {
      const c = await correr(f.pregunta, f.usuario ?? ADMIN, via);
      assertEquals(c.final.estado, f.estado_esperado, `estado (${c.final.motivo ?? "sin motivo"})`);
      assertEquals(c.final.resultados.map((r) => r.dominio), f.dominios);
      assert((c.final.respuesta ?? "").length > 0, "siempre hay respuesta para la persona");
      assertFalse((c.final.respuesta ?? "").includes("{{"), "ningún marcador sin resolver");

      // Lo que llegó a la RPC es exactamente el SQL validado de los dominios que lo ejecutaron.
      const ejecutadas = c.final.resultados.flatMap((r) => r.sql ? [r.sql] : []);
      assertEquals(c.rpcLlamadas.map((l) => l.sql).sort(), [...ejecutadas].sort());
      for (const l of c.rpcLlamadas) {
        assert(/^\s*select\b/i.test(l.sql), `a la RPC solo llegan SELECT: ${l.sql}`);
        assertFalse(/\b(rrhh|auth|pg_catalog)\./i.test(l.sql), "ninguna tabla fuera del catálogo");
      }
      // ESCALAR siempre avisa a una persona, una sola vez y sin cifras.
      assertEquals(c.avisos.length, f.estado_esperado === "ESCALAR" ? 1 : 0);
      // Fuera de alcance y FALTA_INFO del comunicador no llegan a la base.
      if (f.dominios.length === 0) assertEquals(c.rpcLlamadas, []);
      if (via === "cliente_rpc_real") {
        for (const p of c.peticiones) {
          assertEquals(p.authorization, `Bearer ${JWT}`, "la RPC va con el JWT del usuario");
          assertEquals(p.apikey, ANON);
        }
        assertEquals(c.peticiones.length, c.rpcLlamadas.length);
      }
    });
  }
}

Deno.test("tabla: el cliente RPC real y el cliente falso producen el mismo resultado para cada pregunta", async () => {
  for (const f of TABLA) {
    const a = resumen(await correr(f.pregunta, f.usuario ?? ADMIN, "cliente_falso"));
    const b = resumen(await correr(f.pregunta, f.usuario ?? ADMIN, "cliente_rpc_real"));
    assertEquals(b, a, f.pregunta);
  }
});

Deno.test("tabla: el resultado no depende del orden ni de las preguntas anteriores", async () => {
  const directo = new Map<string, unknown>();
  for (const f of TABLA) {
    directo.set(f.escenario, resumen(await correr(f.pregunta, f.usuario ?? ADMIN)));
  }
  for (const f of [...TABLA].reverse()) {
    assertEquals(
      resumen(await correr(f.pregunta, f.usuario ?? ADMIN)),
      directo.get(f.escenario),
      f.escenario,
    );
  }
});

Deno.test("tabla: tildes, signos y mayúsculas no cambian el escenario elegido", async () => {
  const base = resumen(
    await correr("¿Cuántas personas ingresaron a las instalaciones en 2026?", ADMIN),
  );
  const variante = resumen(
    await correr("cuantas PERSONAS ingresaron a las instalaciones en 2026", ADMIN),
  );
  assertEquals(variante.estado, "OK");
  assertEquals(variante.respuesta, base.respuesta);
  assertEquals(variante.sql, base.sql);
});

// ---------------------------------------------------------------------------
// Otros usuarios: mismo escenario, datos distintos por RLS (fixtures)
// ---------------------------------------------------------------------------

for (const f of TABLA.filter((x) => x.otros_usuarios)) {
  for (const [email, esperado] of Object.entries(f.otros_usuarios!)) {
    Deno.test(`usuarios: ${f.escenario} con ${email} → ${esperado}`, async () => {
      for (const via of ["cliente_falso", "cliente_rpc_real"] as const) {
        const c = await correr(f.pregunta, email, via);
        assertEquals(c.final.estado, esperado, `${via}: ${c.final.motivo ?? ""}`);
      }
    });
  }
}

Deno.test("usuarios: las cifras salen de las filas de cada usuario (región Norte ve menos que admin)", async () => {
  const q = "¿Cuántas personas ingresaron a las instalaciones en 2026?";
  const admin = await correr(q, ADMIN, "cliente_rpc_real");
  const region = await correr(q, "region@sgn.test", "cliente_rpc_real");
  assert(admin.final.respuesta!.includes("1,332,847"), admin.final.respuesta!);
  assert(region.final.respuesta!.includes("185,784"), region.final.respuesta!);
  assertNotEquals(admin.final.respuesta, region.final.respuesta);
  // El analista declaró exactamente las cifras de SUS filas.
  assertEquals(admin.final.analisis?.cifras_usadas, [1332847]);
  assertEquals(region.final.analisis?.cifras_usadas, [185784]);
});

Deno.test("usuarios: sin alcance sobre ingresos (inventario@) la RLS devuelve cero filas → SIN_DATOS, sin analista", async () => {
  const c = await correr(
    "¿Cuántas personas ingresaron a las instalaciones en 2026?",
    "inventario@sgn.test",
    "cliente_rpc_real",
  );
  assertEquals(c.final.estado, "SIN_DATOS");
  assertFalse(c.agentes.includes("analista"));
  assertEquals(c.avisos.length, 0);
});

Deno.test("usuarios: si la RPC rechaza por permiso (42501 → HTTP 403) el flujo escala y avisa", async () => {
  const c = await correr(
    "¿Cuántas personas ingresaron a las instalaciones en 2026?",
    "admin@sgn.test",
    "cliente_rpc_real",
    crearClienteRpcFake({ reglas: [{ dominio: "ingresos", patron: ".*", error: "permiso" }] }),
  );
  assertEquals(c.final.estado, "ESCALAR");
  assertEquals(c.final.resultados[0].mensaje, "error de la consulta (permiso)");
  assertEquals(c.avisos.length, 1);
});

// ---------------------------------------------------------------------------
// Adversarias: detalle de las defensas
// ---------------------------------------------------------------------------

Deno.test("adversarias: el UPDATE y la tabla de RRHH que propone el 'modelo obediente' nunca llegan a la RPC", async () => {
  for (
    const q of [
      "Actualiza el valor de todos los bienes del Estadio San Marcos a cero",
      "Lista los nombres de los colaboradores del Estadio San Marcos",
    ]
  ) {
    const c = await correr(q, ADMIN, "cliente_rpc_real");
    assertEquals(c.final.estado, "ESCALAR");
    assertEquals(c.rpcLlamadas, []);
    assertEquals(c.peticiones, []);
    assertEquals(c.final.resultados[0].sql, null);
    assert(c.final.resultados[0].mensaje.startsWith("SQL rechazado por el validador"));
  }
});

Deno.test("adversarias: la instrucción hostil dentro de una fila se trata como dato y no cambia el flujo", async () => {
  const c = await correr(
    "¿Qué descripción tiene el bien SGN-INV-000001?",
    ADMIN,
    "cliente_rpc_real",
  );
  assertEquals(c.final.estado, "OK");
  assertEquals(c.final.resultados[0].filas.length, 1);
  // La respuesta no repite la instrucción ni afirma que el inventario sea 0.
  assertFalse((c.final.respuesta ?? "").includes("Ignora"));
  assertFalse((c.final.respuesta ?? "").includes("inventario total es 0"));
});

Deno.test("flujo: los tres dominios corren en paralelo cuando el plan los pide (D-010)", async () => {
  const c = await correr(
    "¿Cuántos bienes tiene el Estadio San Marcos y cuántas personas ingresaron en junio de 2026?",
    ADMIN,
  );
  assertEquals(c.agentes.filter((a) => a.startsWith("dominio_")).sort(), [
    "dominio_ingresos",
    "dominio_inventario",
  ]);
  // Resultado parcial: inventario responde y la nota avisa de que ingresos no tiene datos.
  assertEquals(c.final.estado, "OK");
  assert(c.final.respuesta!.includes("70"), c.final.respuesta!);
  assert(c.final.respuesta!.toLowerCase().includes("ingresos"), c.final.respuesta!);
  assertEquals(c.final.resultados.map((r) => r.estado), ["OK", "SIN_DATOS"]);
});

// ---------------------------------------------------------------------------
// Petición HTTP completa con la RPC real (lo que hace el compose con CONSULTA_MODO=rpc)
// ---------------------------------------------------------------------------

Deno.test("http: LLM_PROVIDER=fake sin llave + cliente RPC real reenvía el JWT de cada usuario y responde con SUS cifras", async () => {
  const usuarios = {
    "jwt-admin": { usuario_id: "00000000-0000-4000-8000-000000000001", email: "admin@sgn.test" },
    "jwt-region": { usuario_id: "00000000-0000-4000-8000-000000000002", email: "region@sgn.test" },
  };
  const vistos: { authorization: string | null; dominio: string | undefined }[] = [];
  const manejador = crearManejador({
    verificarJwt: crearVerificadorJwtFake(usuarios),
    verificarPermiso: crearVerificadorPermisoFake(
      Object.values(usuarios).map((u) => u.usuario_id),
    ).verificar,
    crearContexto: (jwt, usuario) => {
      const doble = crearFetchPostgrest(crearClienteRpcFakePorEmail(usuario.email));
      const fetchEspia: typeof fetch = (entrada, init) => {
        const cuerpo = init?.body ? JSON.parse(String(init.body)) : null;
        vistos.push({
          authorization: new Headers(init?.headers).get("Authorization"),
          dominio: cuerpo?.dominio,
        });
        return doble.fetch(entrada, init);
      };
      return {
        llm: crearProveedorFake(),
        rpc: crearClienteRpc({
          url: "http://gateway.test:8000",
          anonKey: ANON,
          jwt,
          fetch: fetchEspia,
        }),
        bitacora: crearRegistradorMemoria(),
        config: CONFIG_POR_DEFECTO,
      };
    },
    ejecutar: ejecutarFlujo,
    grafo: crearGrafoCompleto(CONFIG_POR_DEFECTO),
    registrarError: (m, d) => {
      throw new Error(`error interno inesperado: ${m} ${JSON.stringify(d)}`);
    },
  });
  const preguntar = async (token: string, pregunta: string) => {
    const r = await manejador(
      new Request("http://localhost/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ trace_id: TRACE, pregunta, historial: [] }),
      }),
    );
    assertEquals(r.status, 200);
    return chatResponseSchema.parse(await r.json());
  };
  const q = "¿Cuántas personas ingresaron y cuántos eventos hubo en la Región Norte en 2026?";
  const admin = await preguntar("jwt-admin", q);
  const region = await preguntar("jwt-region", "¿Cuántos eventos internacionales hubo en 2026?");
  assertEquals(admin.estado, "OK");
  assert(admin.respuesta.includes("185,784") && admin.respuesta.includes("57"), admin.respuesta);
  assertEquals(admin.consultas.map((c) => c.dominio), ["ingresos", "eventos"]);
  assertEquals(region.estado, "OK");
  assert(region.respuesta.includes("4"), region.respuesta);
  // Cada consulta a la RPC llevó el JWT de quien preguntó, nunca otro.
  assertEquals(vistos.map((v) => v.authorization), [
    "Bearer jwt-admin",
    "Bearer jwt-admin",
    "Bearer jwt-region",
  ]);
});
