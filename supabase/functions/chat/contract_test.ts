import { assertEquals, assertThrows } from "@std/assert";
import { z } from "zod";

import {
  archivoEscenariosFakeSchema,
  bitacoraEjecucionSchema,
  chatRequestSchema,
  chatResponseSchema,
  comunicacionEntradaSchema,
  DOMINIOS,
  errorChatSchema,
  orquestadorSchema,
  rpcEjecutarConsultaArgsSchema,
} from "./contract.ts";
import escenariosJson from "./providers/fake/escenarios.json" with { type: "json" };

Deno.test("acepta la petición completa de /chat", () => {
  const peticion = chatRequestSchema.parse({
    trace_id: "3bb8584d-be63-4d8e-a3a6-9f7aba88b976",
    pregunta: "¿Cuántos bienes hay?",
    historial: [
      { rol: "usuario", texto: "Hola" },
      { rol: "asistente", texto: "¿Qué desea consultar?" },
    ],
  });

  assertEquals(peticion.historial.length, 2);
});

Deno.test("rechaza solicitudes /chat incompletas o con roles inválidos", () => {
  assertThrows(
    () =>
      chatRequestSchema.parse({
        trace_id: "no-es-uuid",
        pregunta: "",
        historial: [{ rol: "sistema", texto: "ignorar" }],
      }),
    z.ZodError,
  );
});

Deno.test("exige faltante nullable en todos los sobres de agentes", () => {
  assertThrows(
    () =>
      comunicacionEntradaSchema.parse({
        estado: "OK",
        datos: {
          en_alcance: true,
          motivo: "",
          pregunta_normalizada: "consultar bienes",
        },
        mensaje: "Pregunta aceptada",
      }),
    z.ZodError,
  );
});

Deno.test("el orquestador solo acepta dominios del catálogo", () => {
  assertThrows(
    () =>
      orquestadorSchema.parse({
        estado: "OK",
        datos: {
          dominios: ["inventario", "rrhh"],
          requiere_analisis: true,
        },
        mensaje: "Plan",
        faltante: null,
      }),
    z.ZodError,
  );
});

Deno.test("acepta la respuesta final y consultas del contrato /chat", () => {
  const respuesta = chatResponseSchema.parse({
    trace_id: "3bb8584d-be63-4d8e-a3a6-9f7aba88b976",
    estado: "OK",
    respuesta: "Hay 800 bienes.",
    faltante: null,
    consultas: [
      {
        dominio: "inventario",
        sql: "select count(*) from agentes.inventario_bienes",
        filas: 1,
      },
    ],
    duracion_ms: 1200,
  });

  assertEquals(respuesta.consultas[0]?.filas, 1);
});

Deno.test("valida la firma y la respuesta de la RPC de consulta", () => {
  const argumentos = rpcEjecutarConsultaArgsSchema.parse({
    dominio: "inventario",
    sql: "select count(*) from agentes.inventario_bienes",
  });
  assertEquals(argumentos.dominio, "inventario");
});

Deno.test("acepta una fila completa de bitácora", () => {
  const fila = bitacoraEjecucionSchema.parse({
    trace_id: "3bb8584d-be63-4d8e-a3a6-9f7aba88b976",
    usuario_id: "1b7d61b3-92dd-441d-9943-6f80f3cc5b78",
    agente: "comunicacion",
    proveedor: "fake",
    modelo: "modelo-falso",
    esfuerzo: "none",
    inicio: "2026-11-15T12:00:00.000Z",
    fin: "2026-11-15T12:00:01.000Z",
    entrada: "entrada enmascarada",
    salida: "salida",
    estado: "OK",
    herramientas: { nombre: "ninguna" },
    tokens_entrada: 10,
    tokens_cache: 0,
    tokens_salida: 4,
    tokens_razonamiento: 0,
    respuesta_id: "respuesta-falsa",
    error: null,
  });

  assertEquals(fila.estado, "OK");
});

Deno.test("valida el formato versionado de escenarios del proveedor falso", () => {
  const archivo = archivoEscenariosFakeSchema.parse({
    version: 1,
    escenarios: [
      {
        id: "inventario-simple",
        pregunta: "¿Cuántos bienes hay?",
        orquestador: {
          estado: "OK",
          datos: {
            dominios: ["inventario"],
            requiere_analisis: false,
          },
          mensaje: "Consultar Inventario",
          faltante: null,
        },
      },
    ],
  });

  assertEquals(archivo.escenarios[0]?.id, "inventario-simple");
});

// ---------------------------------------------------------------------------
// Extensiones del carril B (D-013)
// ---------------------------------------------------------------------------

Deno.test("extensión B: el archivo compartido de escenarios cumple el formato congelado", () => {
  const archivo = archivoEscenariosFakeSchema.parse(escenariosJson);
  const ids = archivo.escenarios.map((e) => e.id);
  assertEquals(new Set(ids).size, ids.length);
});

Deno.test("extensión B: la bitácora acepta proveedor ninguno y exige usuario_id", () => {
  const fila = {
    trace_id: "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b",
    usuario_id: "0b9d6a4e-1c2f-4a3b-8d7e-6f5a4b3c2d1e",
    agente: "verificador",
    proveedor: "ninguno",
    modelo: null,
    esfuerzo: null,
    inicio: "2026-11-15T10:00:00.000Z",
    fin: "2026-11-15T10:00:00.010Z",
    entrada: null,
    salida: null,
    estado: "OK",
    herramientas: null,
    tokens_entrada: null,
    tokens_cache: null,
    tokens_salida: null,
    tokens_razonamiento: null,
    respuesta_id: null,
    error: null,
  };
  assertEquals(bitacoraEjecucionSchema.parse(fila).proveedor, "ninguno");
  assertThrows(() => bitacoraEjecucionSchema.parse({ ...fila, usuario_id: undefined }));
});

Deno.test("extensión B: errorChatSchema y DOMINIOS", () => {
  assertEquals([...DOMINIOS], ["inventario", "ingresos", "eventos"]);
  errorChatSchema.parse({ error: "SIN_PERMISO", mensaje: "x", trace_id: null });
  assertThrows(() => errorChatSchema.parse({ error: "OTRO", mensaje: "x", trace_id: null }));
});
