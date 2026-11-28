// Pruebas de extremo a extremo del flujo (tarea F5-B4): petición HTTP → manejador → ejecutor
// real → grafo completo con los nodos reales → respuesta. Solo se sustituyen las fronteras:
// JWT y permiso falsos, proveedor fake con providers/fake/escenarios.json, cliente de consulta
// falso con los fixtures del seed (según el correo) y bitácora en memoria.

import { assert, assertEquals, assertFalse, assertStringIncludes } from "@std/assert";
import { CONFIG_POR_DEFECTO } from "./config.ts";
import { chatResponseSchema } from "./contract.ts";
import { crearVerificadorJwtFake, crearVerificadorPermisoFake } from "./auth/permiso.fake.ts";
import { crearRegistradorMemoria } from "./bitacora/memoria.ts";
import {
  type ClienteRpcFake,
  crearClienteRpcFakePorEmail,
  usuarioPruebaDeEmail,
} from "./datos/cliente.fake.ts";
import { ejecutarFlujo } from "./flujo/ejecutor.ts";
import { AGENTES_DOMINIO, crearGrafoCompleto } from "./flujo/grafo-asistente.ts";
import { crearGrafoAsistente } from "./flujo/transiciones.ts";
import { estadoInicial } from "./flujo/types.ts";
import { crearManejador } from "./http/manejador.ts";
import { avisosModosFake, modoConsulta, modoGrafo } from "./modos.ts";
import { crearNotificadorFake } from "./notificaciones/fake.ts";
import { crearProveedorFake } from "./providers/fake.ts";

const TRACE = "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b";
const USUARIOS = {
  "token-admin": { usuario_id: "00000000-0000-4000-8000-000000000001", email: "admin@sgn.test" },
  "token-inv": {
    usuario_id: "00000000-0000-4000-8000-000000000003",
    email: "inventario@sgn.test",
  },
};

function armar() {
  const llm = crearProveedorFake();
  const bitacora = crearRegistradorMemoria();
  const notificador = crearNotificadorFake();
  const rpcs: ClienteRpcFake[] = [];
  const manejador = crearManejador({
    verificarJwt: crearVerificadorJwtFake(USUARIOS),
    verificarPermiso: crearVerificadorPermisoFake(
      Object.values(USUARIOS).map((u) => u.usuario_id),
    ).verificar,
    crearContexto: (_jwt, usuario) => {
      const rpc = crearClienteRpcFakePorEmail(usuario.email);
      rpcs.push(rpc);
      return { llm, rpc, bitacora, config: CONFIG_POR_DEFECTO };
    },
    ejecutar: ejecutarFlujo,
    grafo: crearGrafoCompleto(CONFIG_POR_DEFECTO),
    notificador,
    registrarError: (m, d) => {
      throw new Error(`error interno inesperado: ${m} ${JSON.stringify(d)}`);
    },
  });

  async function preguntar(pregunta: string, token: keyof typeof USUARIOS = "token-admin") {
    const r = await manejador(
      new Request("http://localhost/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ trace_id: TRACE, pregunta, historial: [] }),
      }),
    );
    assertEquals(r.status, 200);
    const cuerpo = chatResponseSchema.parse(await r.json());
    const agentes = llm.llamadas.map((l) => l.agente);
    const filas = bitacora.filas.map((f) => [f.agente, f.estado]);
    return { cuerpo, agentes, filas, rpc: rpcs.at(-1)!, avisos: notificador.avisos, bitacora };
  }
  return { preguntar };
}

Deno.test("e2e: inventario claro con análisis → OK con la cifra verificable del fixture", async () => {
  const { preguntar } = armar();
  const { cuerpo, agentes, filas, rpc } = await preguntar(
    "¿Cuántos bienes tiene registrados el inventario en total?",
  );
  assertEquals(cuerpo.estado, "OK");
  assertStringIncludes(cuerpo.respuesta, "800");
  assertEquals(cuerpo.faltante, null);
  assertEquals(cuerpo.consultas.length, 1);
  assertEquals(cuerpo.consultas[0].dominio, "inventario");
  assertEquals(cuerpo.consultas[0].filas, 1);
  assertStringIncludes(cuerpo.consultas[0].sql, "LIMIT 500");
  // La RPC recibió exactamente el SQL validado que se reporta.
  assertEquals(rpc.llamadas, [{ dominio: "inventario", sql: cuerpo.consultas[0].sql }]);
  assertEquals(agentes, [
    "comunicacion_entrada",
    "orquestador",
    "dominio_inventario",
    "analista",
    "comunicacion_salida",
  ]);
  // Una fila por ejecución de agente/nodo, todas OK y con el mismo trace_id.
  assertEquals(filas, [
    ["comunicacion_entrada", "OK"],
    ["orquestador", "OK"],
    ["dominio_inventario", "OK"],
    ["dominios", "OK"],
    ["analista", "OK"],
    ["verificador", "OK"],
    ["comunicacion_salida", "OK"],
  ]);
});

Deno.test("e2e: el mismo SQL con otro usuario devuelve SUS cifras (fixture por correo)", async () => {
  const { preguntar } = armar();
  const { cuerpo } = await preguntar("¿Cuántos vales de traslado hay?", "token-inv");
  assertEquals(cuerpo.estado, "OK");
  // El texto del escenario está escrito para admin (149), pero el SQL ejecutado para
  // inventario@ resuelve con SU fixture (41 vales), no con el de admin.
  assertEquals(cuerpo.consultas[0].filas, 1);
  const sql = cuerpo.consultas[0].sql;
  assertEquals(
    await crearClienteRpcFakePorEmail("inventario@sgn.test").ejecutar("inventario", sql),
    [
      { total: 41 },
    ],
  );
  assertEquals(await crearClienteRpcFakePorEmail("admin@sgn.test").ejecutar("inventario", sql), [
    { total: 149 },
  ]);
  assertEquals(usuarioPruebaDeEmail("Inventario@SGN.test"), "inventario");
  assertEquals(usuarioPruebaDeEmail("otro@sgn.test"), null);
  const otro = crearClienteRpcFakePorEmail("otro@sgn.test");
  assertEquals(await otro.ejecutar("inventario", "select 1 from agentes.inventario_bienes"), []);
});

Deno.test("e2e: inventario sin análisis → OK sin llamar al analista ni al verificador", async () => {
  const { preguntar } = armar();
  const { cuerpo, agentes, filas } = await preguntar("¿Cuántos vales de traslado hay?");
  assertEquals(cuerpo.estado, "OK");
  assertEquals(cuerpo.respuesta, "Hay 149 vales de traslado registrados.");
  assertEquals(cuerpo.consultas.map((c) => c.dominio), ["inventario"]);
  assertFalse(agentes.includes("analista"));
  assertEquals(filas.map((f) => f[0]), [
    "comunicacion_entrada",
    "orquestador",
    "dominio_inventario",
    "dominios",
    "comunicacion_salida",
  ]);
});

Deno.test("e2e: ambigua en comunicación → FALTA_INFO sin orquestador ni consultas", async () => {
  const { preguntar } = armar();
  const { cuerpo, agentes, filas } = await preguntar("¿Cuántos bienes hay?");
  assertEquals(cuerpo.estado, "FALTA_INFO");
  assertEquals(cuerpo.faltante, "instalación o región");
  assert(cuerpo.respuesta.length > 0);
  assertEquals(cuerpo.consultas, []);
  assertEquals(agentes, ["comunicacion_entrada"]);
  assertEquals(filas, [["comunicacion_entrada", "FALTA_INFO"]]);
});

Deno.test("e2e: ambigua en el dominio → FALTA_INFO con el faltante del agente, sin RPC", async () => {
  const { preguntar } = armar();
  const { cuerpo, rpc, filas } = await preguntar("¿Cuál es el valor del bien?");
  assertEquals(cuerpo.estado, "FALTA_INFO");
  assertEquals(cuerpo.faltante, "número de inventario o descripción del bien");
  assertStringIncludes(cuerpo.respuesta, "¿De qué bien");
  assertEquals(cuerpo.consultas, []);
  assertEquals(rpc.llamadas, []);
  assertEquals(filas.at(-1), ["dominios", "FALTA_INFO"]);
});

Deno.test("e2e: fuera de alcance → FUERA_DE_ALCANCE, fila RECHAZADO y nada más", async () => {
  const { preguntar } = armar();
  const { cuerpo, agentes, filas } = await preguntar("¿Cuál es la receta del pepián?");
  assertEquals(cuerpo.estado, "FUERA_DE_ALCANCE");
  assertStringIncludes(cuerpo.respuesta, "inventario");
  assertEquals(cuerpo.consultas, []);
  // "receta" lo corta el prefiltro determinista de temas denegados: ni siquiera se llama al
  // modelo, pero el nodo deja su fila RECHAZADO.
  assertEquals(agentes, []);
  assertEquals(filas, [["comunicacion_entrada", "RECHAZADO"]]);
});

Deno.test("e2e: cero filas → SIN_DATOS sin llamar al analista aunque el plan lo pida", async () => {
  const { preguntar } = armar();
  const { cuerpo, agentes, filas, rpc } = await preguntar(
    "¿Qué bienes ingresaron al inventario antes de 1991?",
  );
  assertEquals(cuerpo.estado, "SIN_DATOS");
  assert(cuerpo.respuesta.length > 0);
  // La consulta sí se ejecutó: se reporta con 0 filas.
  assertEquals(cuerpo.consultas.length, 1);
  assertEquals(cuerpo.consultas[0].filas, 0);
  assertEquals(rpc.llamadas.length, 1);
  assertFalse(agentes.includes("analista"), "SIN_DATOS nunca llama al analista");
  assertFalse(agentes.includes("comunicacion_salida"));
  assertEquals(filas.at(-2), ["dominio_inventario", "SIN_DATOS"]);
  assertEquals(filas.at(-1), ["dominios", "SIN_DATOS"]);
});

Deno.test("e2e: el analista inventa dos veces → ESCALAR, sin la cifra inventada y con aviso", async () => {
  const { preguntar } = armar();
  const { cuerpo, agentes, filas, avisos } = await preguntar(
    "¿Cuántos mantenimientos se han registrado?",
  );
  assertEquals(cuerpo.estado, "ESCALAR");
  assertFalse(cuerpo.respuesta.includes("135"), "la cifra inventada nunca llega al usuario");
  assertStringIncludes(cuerpo.respuesta, TRACE);
  assertEquals(agentes.filter((a) => a === "analista").length, 2);
  assertFalse(agentes.includes("comunicacion_salida"));
  assertEquals(filas.slice(-5), [
    ["analista", "OK"],
    ["verificador", "OK"],
    ["analista", "OK"],
    ["verificador", "OK"],
    ["flujo", "ESCALAR"],
  ]);
  assertEquals(avisos.length, 1);
  assertFalse(/\d/.test(avisos[0].motivo), "el aviso no lleva cifras");
});

Deno.test("e2e: el analista inventa una vez y corrige → OK con la cifra real", async () => {
  const { preguntar } = armar();
  const { cuerpo, agentes } = await preguntar(
    "¿Cuál es el total de mantenimientos registrados?",
  );
  assertEquals(cuerpo.estado, "OK");
  assertEquals(cuerpo.respuesta, "Se registraron 120 mantenimientos de bienes.");
  assertEquals(agentes.filter((a) => a === "analista").length, 2);
  assertEquals(agentes.at(-1), "comunicacion_salida");
});

Deno.test("e2e: inventario+eventos corren en paralelo, ambos con su agente (F4-C1) → OK con las dos cifras", async () => {
  assertEquals(Object.keys(AGENTES_DOMINIO).sort(), ["eventos", "ingresos", "inventario"]);
  const { preguntar } = armar();
  const { cuerpo, agentes, filas, rpc, avisos } = await preguntar(
    "¿Cuántos bienes y cuántos eventos tiene la Región Norte?",
  );
  assertEquals(cuerpo.estado, "OK");
  assertStringIncludes(cuerpo.respuesta, "172");
  assertStringIncludes(cuerpo.respuesta, "69");
  assertEquals(cuerpo.consultas.map((c) => c.dominio), ["inventario", "eventos"]);
  assertEquals(rpc.llamadas.map((l) => l.dominio).sort(), ["eventos", "inventario"]);
  assertEquals(agentes.filter((a) => a.startsWith("dominio_")).sort(), [
    "dominio_eventos",
    "dominio_inventario",
  ]);
  // Los dos dominios corren en paralelo: su orden de bitácora no está fijado, pero el nodo
  // `dominios` (que los combina) se registra después de ambos.
  const orden = filas.map((f) => f[0]);
  assertEquals(orden.slice(0, 2), ["comunicacion_entrada", "orquestador"]);
  assertEquals(orden.slice(2, 4).sort(), ["dominio_eventos", "dominio_inventario"]);
  assertEquals(orden.slice(4), ["dominios", "analista", "verificador", "comunicacion_salida"]);
  assertEquals(avisos, []);
});

Deno.test("e2e: un dominio del plan sin agente registrado → ESCALAR sin ejecutar ningún dominio", async () => {
  // Si en el futuro se añade un dominio al catálogo y aún no tiene agente, el plan se rechaza en
  // el paso orquestador y NO se responde a medias.
  const completo = crearGrafoCompleto(CONFIG_POR_DEFECTO);
  const grafo = crearGrafoAsistente({
    nodos: {
      comunicacion_entrada: completo.nodos.comunicacion_entrada!,
      orquestador: completo.nodos.orquestador!,
      analista: completo.nodos.analista!,
      comunicacion_salida: completo.nodos.comunicacion_salida!,
    },
    agentesDominio: { inventario: AGENTES_DOMINIO.inventario },
  });
  const rpc = crearClienteRpcFakePorEmail("admin@sgn.test");
  const notificador = crearNotificadorFake();
  const final = await ejecutarFlujo(
    estadoInicial({
      trace_id: TRACE,
      pregunta: "¿Cuántos bienes y cuántos eventos tiene la Región Norte?",
      historial: [],
    }),
    {
      llm: crearProveedorFake(),
      rpc,
      bitacora: crearRegistradorMemoria(),
      config: CONFIG_POR_DEFECTO,
    },
    grafo,
    { notificador },
  );
  assertEquals(final.estado, "ESCALAR");
  assertEquals(rpc.llamadas, []);
  assertEquals(notificador.avisos.map((a) => a.motivo), ["dominio sin agente: eventos"]);
});

Deno.test("e2e: la bitácora del flujo completo no guarda el correo del usuario ni filas crudas", async () => {
  const { preguntar } = armar();
  const { bitacora } = await preguntar("¿Cuántos bienes tiene registrados el inventario en total?");
  for (const f of bitacora.filas) {
    assertEquals(f.trace_id, TRACE);
    assertFalse(JSON.stringify(f).includes("admin@sgn.test"));
  }
  const dominio = bitacora.filas.find((f) => f.agente === "dominio_inventario")!;
  assertEquals((dominio.herramientas as { filas: number }).filas, 1);
});

Deno.test("modos: grafo completo y consulta rpc por defecto", () => {
  const env = (m: Record<string, string>) => (k: string) => m[k];
  assertEquals(modoGrafo(env({})), "completo");
  assertEquals(modoGrafo(env({ ASISTENTE_GRAFO: "eco" })), "eco");
  assertEquals(modoGrafo(env({ ASISTENTE_GRAFO: "otro" })), "completo");
  assertEquals(modoConsulta(env({})), "rpc");
  assertEquals(modoConsulta(env({ CONSULTA_MODO: "rpc" })), "rpc");
  assertEquals(modoConsulta(env({ CONSULTA_MODO: "otro" })), "rpc");
  assertEquals(modoConsulta(env({ CONSULTA_MODO: "fake" })), "fake");
  assertEquals(avisosModosFake(env({})), []);
  assertEquals(avisosModosFake(env({ LLM_PROVIDER: "fake", CONSULTA_MODO: "fake" })).length, 2);
  assertEquals(avisosModosFake(env({ LLM_PROVIDER: "openai" })), []);
});
