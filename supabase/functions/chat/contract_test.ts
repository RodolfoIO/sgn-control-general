import { assert, assertEquals, assertFalse } from "@std/assert";
import { PeticionChat, RespuestaChat, SobreOrquestador } from "./contract.ts";

const TRACE = "6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";

Deno.test("contrato: petición válida aplica historial vacío por defecto", () => {
  const p = PeticionChat.parse({ trace_id: TRACE, pregunta: "¿Cuántos bienes hay?" });
  assertEquals(p.historial, []);
});

Deno.test("contrato: petición sin trace_id uuid, vacía o demasiado larga se rechaza", () => {
  assertFalse(PeticionChat.safeParse({ trace_id: "x", pregunta: "hola" }).success);
  assertFalse(PeticionChat.safeParse({ trace_id: TRACE, pregunta: "   " }).success);
  assertFalse(PeticionChat.safeParse({ trace_id: TRACE, pregunta: "a".repeat(1001) }).success);
});

Deno.test("contrato: el orquestador no acepta dominios fuera del catálogo", () => {
  const r = SobreOrquestador.safeParse({
    estado: "OK",
    datos: { dominios: ["rrhh"], requiere_analisis: false },
    mensaje: "",
    faltante: null,
  });
  assertFalse(r.success);
});

Deno.test("contrato: faltante es requerido (nullable, no opcional)", () => {
  const r = SobreOrquestador.safeParse({
    estado: "OK",
    datos: { dominios: ["inventario"], requiere_analisis: false },
    mensaje: "",
  });
  assertFalse(r.success);
});

Deno.test("contrato: la respuesta acepta FUERA_DE_ALCANCE", () => {
  const r = RespuestaChat.safeParse({
    trace_id: TRACE,
    estado: "FUERA_DE_ALCANCE",
    respuesta: "Solo respondo sobre SGN Control.",
    faltante: null,
    consultas: [],
    duracion_ms: 12,
  });
  assert(r.success);
});
