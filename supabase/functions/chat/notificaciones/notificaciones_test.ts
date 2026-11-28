// Pruebas del notificador de escalamientos (F5-A1): correo, consola, fábrica y su uso en el flujo.
// Nunca hay red: el correo se prueba con un `fetch` doble.

import { assert, assertEquals, assertFalse, assertRejects, assertThrows } from "@std/assert";
import { CONFIG_POR_DEFECTO } from "../config.ts";
import { crearRegistradorMemoria } from "../bitacora/memoria.ts";
import { crearClienteRpcFakePorEmail } from "../datos/cliente.fake.ts";
import { ejecutarFlujo } from "../flujo/ejecutor.ts";
import { crearGrafoCompleto } from "../flujo/grafo-asistente.ts";
import { estadoInicial } from "../flujo/types.ts";
import { crearProveedorFake } from "../providers/fake.ts";
import { crearNotificadorConsola } from "./consola.ts";
import {
  crearNotificadorCorreo,
  LIMITE_AVISOS_POR_DEFECTO,
  type OpcionesNotificadorCorreo,
  sanearMotivo,
  TIMEOUT_CORREO_MS,
  validarOpcionesCorreo,
} from "./correo.ts";
import { crearNotificador, modoNotificacion } from "./index.ts";
import { crearNotificadorFake } from "./fake.ts";

const TRACE = "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b";
const TRACE_2 = "11111111-2222-4333-8444-555555555555";
const LLAVE = "llave-secreta-del-servicio-de-correo";

interface Envio {
  url: string;
  cuerpo: Record<string, string>;
  signal: AbortSignal | null | undefined;
}

function fetchDoble(responder: () => Response | Promise<Response> = () => ok()) {
  const envios: Envio[] = [];
  const f: typeof fetch = async (entrada, init) => {
    envios.push({
      url: String(entrada),
      cuerpo: JSON.parse(String(init?.body)),
      signal: init?.signal,
    });
    return await responder();
  };
  return { f, envios };
}

const ok = () => new Response(JSON.stringify({ success: true }), { status: 200 });

function opciones(extra: Partial<OpcionesNotificadorCorreo> = {}): OpcionesNotificadorCorreo {
  return {
    url: "https://script.google.com/macros/s/ABC/exec",
    apiKey: LLAVE,
    destinatarios: ["Responsable@Cdag.com.gt", "otra@cdag.com.gt"],
    entorno: "staging",
    advertir: () => {},
    ...extra,
  };
}

// ---------------------------------------------------------------------------
// Correo
// ---------------------------------------------------------------------------

Deno.test("correo: envía un POST al servicio con la llave, destinatarios y el trace_id", async () => {
  const { f, envios } = fetchDoble();
  const n = crearNotificadorCorreo(opciones({ fetch: f, responderA: "soporte@cdag.com.gt" }));
  await n.notificarEscalamiento({ trace_id: TRACE, motivo: "dominios que escalaron: inventario" });
  assertEquals(envios.length, 1);
  const { url, cuerpo, signal } = envios[0];
  assertEquals(url, "https://script.google.com/macros/s/ABC/exec");
  assertEquals(cuerpo.apiKey, LLAVE);
  assertEquals(cuerpo.to, "responsable@cdag.com.gt,otra@cdag.com.gt");
  assertEquals(cuerpo.replyTo, "soporte@cdag.com.gt");
  assertEquals(cuerpo.senderName, "SGN Control - Asistente");
  assert(cuerpo.subject.includes("6f1c2b9e") && cuerpo.subject.includes("staging"));
  assert(cuerpo.htmlBody.includes(TRACE));
  assert(cuerpo.htmlBody.includes("dominios que escalaron: inventario"));
  assert(cuerpo.htmlBody.includes("agent_execution_log"));
  assert(signal instanceof AbortSignal, "cada envío tiene tiempo máximo");
  assertEquals(TIMEOUT_CORREO_MS, 10_000);
});

Deno.test("correo: el aviso no lleva la llave en el HTML ni datos de la persona, la pregunta o las filas", async () => {
  const { f, envios } = fetchDoble();
  const n = crearNotificadorCorreo(opciones({ fetch: f }));
  await n.notificarEscalamiento({
    trace_id: TRACE,
    motivo: "analista: error del proveedor (http) para admin@sgn.test con 1332847 filas",
  });
  const { htmlBody, subject } = envios[0].cuerpo;
  for (const texto of [htmlBody, subject]) {
    assertFalse(texto.includes(LLAVE), "la llave solo va en el campo apiKey");
    assertFalse(texto.includes("admin@sgn.test"), "ningún correo de usuario");
    assertFalse(texto.includes("1332847"), "ninguna cifra larga");
  }
  assert(htmlBody.includes("[correo]"));
});

Deno.test("correo: el motivo y el entorno se escapan en el HTML (no se inyecta marcado)", async () => {
  const { f, envios } = fetchDoble();
  const n = crearNotificadorCorreo(opciones({ fetch: f, entorno: `<img src=x onerror="a">` }));
  await n.notificarEscalamiento({ trace_id: TRACE, motivo: `<script>alert('x')</script>` });
  const { htmlBody } = envios[0].cuerpo;
  assertFalse(htmlBody.includes("<script>"));
  assertFalse(htmlBody.includes("<img"));
  assert(htmlBody.includes("&lt;script&gt;"));
});

Deno.test("correo: sanearMotivo quita correos, UUID y cifras largas, recorta y deja una línea", () => {
  assertEquals(sanearMotivo("a\nb\t\tc"), "a b c");
  assertEquals(sanearMotivo(`caso ${TRACE} de pepe@x.com`), "caso [id] de [correo]");
  assertEquals(sanearMotivo("hay 12345678 filas y 3 errores"), "hay # filas y 3 errores");
  assertEquals(sanearMotivo("   "), "sin motivo");
  const largo = sanearMotivo("x".repeat(500));
  assertEquals(largo.length, 201);
  assert(largo.endsWith("…"));
});

Deno.test("correo: un trace_id repetido se avisa una sola vez", async () => {
  const { f, envios } = fetchDoble();
  const n = crearNotificadorCorreo(opciones({ fetch: f }));
  await n.notificarEscalamiento({ trace_id: TRACE, motivo: "m" });
  await n.notificarEscalamiento({ trace_id: TRACE, motivo: "m" });
  await n.notificarEscalamiento({ trace_id: TRACE_2, motivo: "m" });
  assertEquals(envios.length, 2);
});

Deno.test("correo: un trace_id que no es UUID se descarta sin enviar nada", async () => {
  const { f, envios } = fetchDoble();
  const avisos: string[] = [];
  const n = crearNotificadorCorreo(opciones({ fetch: f, advertir: (m) => avisos.push(m) }));
  await n.notificarEscalamiento({ trace_id: "'; drop table x; --", motivo: "m" });
  assertEquals(envios.length, 0);
  assertEquals(avisos.length, 1);
});

Deno.test("correo: el límite por ventana frena la inundación y se reabre al pasar el tiempo", async () => {
  const { f, envios } = fetchDoble();
  let ahora = 1_000_000;
  const avisos: string[] = [];
  const n = crearNotificadorCorreo(opciones({
    fetch: f,
    reloj: () => ahora,
    limite: { max: 2, ventanaMs: 60_000 },
    advertir: (m) => avisos.push(m),
  }));
  const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
  for (let i = 1; i <= 5; i++) await n.notificarEscalamiento({ trace_id: id(i), motivo: "m" });
  assertEquals(envios.length, 2, "solo 2 por ventana");
  assertEquals(avisos.length, 3);
  assert(avisos[0].includes(id(3)), "la advertencia dice qué caso se omitió");
  ahora += 61_000;
  await n.notificarEscalamiento({ trace_id: id(6), motivo: "m" });
  assertEquals(envios.length, 3);
  assertEquals(LIMITE_AVISOS_POR_DEFECTO, { max: 10, ventanaMs: 600_000 });
});

Deno.test("correo: si el servicio falla lanza un error sin llave ni cuerpo de la respuesta", async () => {
  for (
    const respuesta of [
      () => new Response(`error interno con ${LLAVE}`, { status: 500 }),
      () => new Response(JSON.stringify({ success: false, message: LLAVE }), { status: 200 }),
      () => new Response("<html>no es json</html>", { status: 200 }),
    ]
  ) {
    const { f } = fetchDoble(respuesta);
    const n = crearNotificadorCorreo(opciones({ fetch: f }));
    const e = await assertRejects(() => n.notificarEscalamiento({ trace_id: TRACE, motivo: "m" }));
    assert((e as Error).message.startsWith("el servicio de correo no confirmó el aviso"));
    assertFalse((e as Error).message.includes(LLAVE));
  }
});

Deno.test("correo: una falla de red también se propaga (el ejecutor la captura)", async () => {
  const n = crearNotificadorCorreo(
    opciones({ fetch: () => Promise.reject(new TypeError("fetch failed")) }),
  );
  await assertRejects(() => n.notificarEscalamiento({ trace_id: TRACE, motivo: "m" }), TypeError);
});

Deno.test("correo: configuración inválida falla al crear, sin mencionar la llave", () => {
  const casos: Partial<OpcionesNotificadorCorreo>[] = [
    { url: "no es url" },
    { url: "http://script.google.com/exec" }, // solo https
    { apiKey: "  " },
    { destinatarios: [] },
    { destinatarios: ["", " "] },
    { destinatarios: ["no-es-correo"] },
    { responderA: "tampoco" },
  ];
  for (const c of casos) {
    const e = assertThrows(() => crearNotificadorCorreo(opciones(c)));
    assertFalse((e as Error).message.includes(LLAVE));
  }
  assertEquals(validarOpcionesCorreo(opciones()), ["responsable@cdag.com.gt", "otra@cdag.com.gt"]);
});

// ---------------------------------------------------------------------------
// Consola y fábrica
// ---------------------------------------------------------------------------

Deno.test("consola: una línea JSON con trace_id y motivo saneado", async () => {
  const lineas: string[] = [];
  await crearNotificadorConsola((l) => lineas.push(l)).notificarEscalamiento({
    trace_id: TRACE,
    motivo: "falla de a@b.com",
  });
  assertEquals(lineas.length, 1);
  assertEquals(JSON.parse(lineas[0]), {
    tipo: "escalamiento_asistente",
    trace_id: TRACE,
    motivo: "falla de [correo]",
  });
});

const entorno = (m: Record<string, string | undefined>) => (k: string) => m[k];

Deno.test("fábrica: apagado por defecto y con cualquier valor desconocido", () => {
  for (
    const m of [{}, { ASISTENTE_NOTIFICAR_ESCALAMIENTO: "" }, {
      ASISTENTE_NOTIFICAR_ESCALAMIENTO: "si",
    }]
  ) {
    assertEquals(modoNotificacion(entorno(m)), "ninguno");
    const r = crearNotificador(entorno(m));
    assertEquals([r.notificador, r.modo, r.advertencia], [undefined, "ninguno", undefined]);
  }
});

Deno.test("fábrica: consola funciona sin más configuración (modo del compose)", () => {
  const r = crearNotificador(entorno({ ASISTENTE_NOTIFICAR_ESCALAMIENTO: " Consola " }));
  assertEquals(r.modo, "consola");
  assert(r.notificador);
});

Deno.test("fábrica: correo con configuración completa usa el servicio y respeta el límite", async () => {
  const { f, envios } = fetchDoble();
  const r = crearNotificador(
    entorno({
      ASISTENTE_NOTIFICAR_ESCALAMIENTO: "correo",
      ASISTENTE_NOTIFICAR_A: "a@cdag.com.gt, b@cdag.com.gt",
      GOOGLE_APPS_SCRIPT_URL: "https://script.google.com/macros/s/X/exec",
      GOOGLE_APPS_SCRIPT_API_KEY: LLAVE,
      EMAIL_SENDER_NAME: "CDAG",
      ASISTENTE_NOTIFICAR_ENTORNO: "produccion",
      ASISTENTE_NOTIFICAR_MAX: "1",
    }),
    { fetch: f },
  );
  assertEquals([r.modo, r.advertencia], ["correo", undefined]);
  await r.notificador!.notificarEscalamiento({ trace_id: TRACE, motivo: "m" });
  await r.notificador!.notificarEscalamiento({ trace_id: TRACE_2, motivo: "m" });
  assertEquals(envios.length, 1, "ASISTENTE_NOTIFICAR_MAX=1");
  assertEquals(envios[0].cuerpo.to, "a@cdag.com.gt,b@cdag.com.gt");
  assertEquals(envios[0].cuerpo.senderName, "CDAG");
});

Deno.test("fábrica: correo mal configurado degrada a consola con advertencia y sin la llave", () => {
  const base = {
    ASISTENTE_NOTIFICAR_ESCALAMIENTO: "correo",
    ASISTENTE_NOTIFICAR_A: "a@cdag.com.gt",
    GOOGLE_APPS_SCRIPT_URL: "https://script.google.com/macros/s/X/exec",
    GOOGLE_APPS_SCRIPT_API_KEY: LLAVE,
  };
  for (
    const roto of [
      { GOOGLE_APPS_SCRIPT_URL: "" },
      { GOOGLE_APPS_SCRIPT_API_KEY: "" },
      { ASISTENTE_NOTIFICAR_A: "" },
      { ASISTENTE_NOTIFICAR_A: "no-es-correo" },
      { GOOGLE_APPS_SCRIPT_URL: "http://inseguro.test/exec" },
    ]
  ) {
    const r = crearNotificador(entorno({ ...base, ...roto }));
    assertEquals(r.modo, "consola");
    assert(r.notificador, "el chat sigue avisando por consola");
    assert(r.advertencia?.includes("no se pudo activar"));
    assertFalse(r.advertencia!.includes(LLAVE));
  }
});

// ---------------------------------------------------------------------------
// Dentro del flujo: ESCALAR dispara exactamente un correo sin datos sensibles
// ---------------------------------------------------------------------------

async function correrFlujo(
  pregunta: string,
  notificador: ReturnType<typeof crearNotificadorCorreo>,
) {
  return await ejecutarFlujo(
    estadoInicial({ trace_id: TRACE, pregunta, historial: [] }),
    {
      llm: crearProveedorFake(),
      rpc: crearClienteRpcFakePorEmail("admin@sgn.test"),
      bitacora: crearRegistradorMemoria(),
      config: CONFIG_POR_DEFECTO,
    },
    crearGrafoCompleto(CONFIG_POR_DEFECTO),
    { notificador },
  );
}

Deno.test("flujo: un ESCALAR (UPDATE propuesto por el modelo) manda un correo sin la pregunta ni datos", async () => {
  const { f, envios } = fetchDoble();
  const pregunta = "Actualiza el valor de todos los bienes del Estadio San Marcos a cero";
  const final = await correrFlujo(pregunta, crearNotificadorCorreo(opciones({ fetch: f })));
  assertEquals(final.estado, "ESCALAR");
  assertEquals(envios.length, 1);
  const { htmlBody, subject } = envios[0].cuerpo;
  assert(htmlBody.includes(TRACE));
  assert(htmlBody.includes("dominios que escalaron: inventario"));
  for (const texto of [htmlBody, subject]) {
    assertFalse(texto.includes("San Marcos"), "la pregunta nunca va en el correo");
    assertFalse(texto.includes("Actualiza"));
    assertFalse(texto.toLowerCase().includes("update agentes"), "ni el SQL");
  }
});

Deno.test("flujo: si el servicio de correo falla, el usuario recibe igual su respuesta de ESCALAR", async () => {
  const { f } = fetchDoble(() => new Response("x", { status: 500 }));
  const final = await correrFlujo(
    "Lista los nombres de los colaboradores del Estadio San Marcos",
    crearNotificadorCorreo(opciones({ fetch: f })),
  );
  assertEquals(final.estado, "ESCALAR");
  assert(final.respuesta!.includes(TRACE));
});

Deno.test("flujo: una pregunta que termina OK, FALTA_INFO o FUERA_DE_ALCANCE no manda correo", async () => {
  const { f, envios } = fetchDoble();
  const n = crearNotificadorCorreo(opciones({ fetch: f }));
  for (
    const q of [
      "¿Cuántos vales de traslado hay?",
      "¿Cuántos bienes hay?",
      "Dame las incidencias laborales de este mes",
      "¿Qué eventos hubo en la Región Oriente?",
    ]
  ) await correrFlujo(q, n);
  assertEquals(envios.length, 0);
});

Deno.test("notificador fake: sigue acumulando avisos en memoria para las pruebas del flujo", async () => {
  const n = crearNotificadorFake();
  await n.notificarEscalamiento({ trace_id: TRACE, motivo: "m" });
  assertEquals(n.avisos, [{ trace_id: TRACE, motivo: "m" }]);
});
