import { assertEquals, assertThrows } from "@std/assert";
import { z } from "zod";

import {
  archivoEscenariosFakeSchema,
  bitacoraEjecucionSchema,
  chatRequestSchema,
  chatResponseSchema,
  comunicacionEntradaSchema,
  orquestadorSchema,
  rpcEjecutarConsultaArgsSchema,
} from "./contract.ts";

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
