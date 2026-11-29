import { assertEquals } from "@std/assert";
import { conEnmascarado, enmascarar, enmascararFila } from "./enmascarar.ts";
import type { RegistroEjecucion } from "../contract.ts";

Deno.test("enmascarar: correos", () => {
  assertEquals(
    enmascarar("Contacto: jose.ruiz+inv@cdag.com.gt y ADMIN@sgn.test"),
    "Contacto: [CORREO] y [CORREO]",
  );
});

Deno.test("enmascarar: teléfonos de Guatemala (8 dígitos, con o sin +502)", () => {
  assertEquals(enmascarar("Llama al 5555-1234"), "Llama al [TELEFONO]");
  assertEquals(enmascarar("Tel. 2233 4455 o +502 4012-3456"), "Tel. [TELEFONO] o [TELEFONO]");
  assertEquals(enmascarar("+50277778888"), "[TELEFONO]");
});

Deno.test("enmascarar: no toca cifras de negocio ni números de 8 dígitos que empiezan en 0, 1, 8 o 9", () => {
  const texto = "Hay 800 bienes, 4,715 ingresos, Q 125,000.50 y el código 10002000 o 90001111";
  assertEquals(enmascarar(texto), texto);
});

Deno.test("enmascarar: DPI de 13 dígitos (con o sin separadores)", () => {
  assertEquals(enmascarar("DPI 1234567890101"), "DPI [DPI]");
  assertEquals(enmascarar("DPI 2345 67890 0101."), "DPI [DPI].");
  assertEquals(enmascarar("DPI 2345-67890-0101"), "DPI [DPI]");
});

Deno.test("enmascarar: no confunde un DPI con un teléfono", () => {
  assertEquals(enmascarar("1234567890101"), "[DPI]");
});

Deno.test("enmascarar: tokens JWT y llaves sk-", () => {
  const jwt =
    "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  assertEquals(enmascarar(`Authorization: Bearer ${jwt}`), "Authorization: Bearer [TOKEN]");
  assertEquals(enmascarar("llave sk-proj-AbCdEf123456_xyz"), "llave [TOKEN]");
  assertEquals(enmascarar("sk-corto"), "sk-corto");
});

Deno.test("enmascarar: null se queda null", () => {
  assertEquals(enmascarar(null), null);
});

Deno.test("enmascararFila: enmascara entrada, salida y error, y no muta la original", () => {
  const fila: RegistroEjecucion = {
    trace_id: "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b",
    agente: "eco",
    proveedor: "fake",
    modelo: "m",
    esfuerzo: "none",
    inicio: "2026-11-13T10:00:00.000Z",
    fin: "2026-11-13T10:00:01.000Z",
    entrada: "correo ana@cdag.gt",
    salida: '{"eco":"5555-1234"}',
    estado: "OK",
    herramientas: null,
    tokens_entrada: 1,
    tokens_cache: 0,
    tokens_salida: 1,
    tokens_razonamiento: 0,
    respuesta_id: null,
    error: "falló con sk-abcdefgh12345",
  };
  const r = enmascararFila(fila);
  assertEquals(r.entrada, "correo [CORREO]");
  assertEquals(r.salida, '{"eco":"[TELEFONO]"}');
  assertEquals(r.error, "falló con [TOKEN]");
  assertEquals(fila.entrada, "correo ana@cdag.gt");
});

Deno.test("conEnmascarado: enmascara antes de delegar en cualquier registrador", async () => {
  const recibidas: RegistroEjecucion[] = [];
  const crudo = { registrar: (f: RegistroEjecucion) => Promise.resolve(void recibidas.push(f)) };
  const fila: RegistroEjecucion = {
    trace_id: "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b",
    agente: "eco",
    proveedor: "fake",
    modelo: null,
    esfuerzo: null,
    inicio: "2026-11-13T10:00:00.000Z",
    fin: null,
    entrada: "ana@cdag.gt",
    salida: "5555-1234",
    estado: "OK",
    herramientas: null,
    tokens_entrada: null,
    tokens_cache: null,
    tokens_salida: null,
    tokens_razonamiento: null,
    respuesta_id: null,
    error: null,
  };
  await conEnmascarado(crudo).registrar(fila);
  assertEquals(recibidas[0].entrada, "[CORREO]");
  assertEquals(recibidas[0].salida, "[TELEFONO]");
  // Idempotente: enmascarar lo ya enmascarado no cambia nada.
  assertEquals(enmascararFila(recibidas[0]), recibidas[0]);
});

Deno.test("enmascararFila: enmascara los literales del SQL guardado en herramientas", () => {
  const fila: RegistroEjecucion = {
    trace_id: "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b",
    agente: "dominio_inventario",
    proveedor: "fake",
    modelo: null,
    esfuerzo: null,
    inicio: "2026-11-13T10:00:00.000Z",
    fin: null,
    entrada: null,
    salida: null,
    estado: "OK",
    herramientas: {
      sql:
        "select * from agentes.instalaciones where correo = 'ana@example.com' or tel = '5555-1234'",
      filas: 3,
      lista: [{ q: "ana@example.com" }],
    },
    tokens_entrada: null,
    tokens_cache: null,
    tokens_salida: null,
    tokens_razonamiento: null,
    respuesta_id: null,
    error: null,
  };
  const r = enmascararFila(fila);
  assertEquals(r.herramientas, {
    sql: "select * from agentes.instalaciones where correo = '[CORREO]' or tel = '[TELEFONO]'",
    filas: 3,
    lista: [{ q: "[CORREO]" }],
  });
  assertEquals((fila.herramientas as { filas: number }).filas, 3);
  assertEquals(enmascararFila({ ...fila, herramientas: null }).herramientas, null);
});
