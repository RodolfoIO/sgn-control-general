import { assertEquals, assertThrows } from "@std/assert";

import type { ResultadoDominio } from "./types.ts";
import { combinarResultadosDominios } from "./combinar.ts";

const resultado = (
  dominio: ResultadoDominio["dominio"],
  estado: ResultadoDominio["estado"],
): ResultadoDominio => ({
  dominio,
  estado,
  sql: `select '${dominio}'`,
  vistas: [`agentes.${dominio}`],
  filas: estado === "OK" ? [{ total: 1 }] : [],
  mensaje: estado,
  faltante: estado === "FALTA_INFO" ? "dato faltante" : null,
});

Deno.test("ESCALAR prevalece sobre cualquier otro estado", () => {
  const combinado = combinarResultadosDominios([
    resultado("inventario", "OK"),
    resultado("ingresos", "FALTA_INFO"),
    resultado("eventos", "ESCALAR"),
  ]);

  assertEquals(combinado.estado, "ESCALAR");
});

Deno.test("FALTA_INFO prevalece cuando no hay ESCALAR", () => {
  const combinado = combinarResultadosDominios([
    resultado("inventario", "OK"),
    resultado("ingresos", "FALTA_INFO"),
    resultado("eventos", "SIN_DATOS"),
  ]);

  assertEquals(combinado.estado, "FALTA_INFO");
});

Deno.test("SIN_DATOS solo se devuelve cuando todos los dominios están vacíos", () => {
  const combinado = combinarResultadosDominios([
    resultado("inventario", "SIN_DATOS"),
    resultado("ingresos", "SIN_DATOS"),
  ]);

  assertEquals(combinado.estado, "SIN_DATOS");
});

Deno.test("un dominio con datos permite continuar y reporta los vacíos", () => {
  const combinado = combinarResultadosDominios([
    resultado("inventario", "OK"),
    resultado("eventos", "SIN_DATOS"),
  ]);

  assertEquals(combinado.estado, "OK");
  assertEquals(combinado.resultadosConDatos.map(({ dominio }) => dominio), [
    "inventario",
  ]);
  assertEquals(combinado.dominiosSinDatos, ["eventos"]);
});

Deno.test("todos los dominios con datos permanecen en el resultado", () => {
  const combinado = combinarResultadosDominios([
    resultado("inventario", "OK"),
    resultado("ingresos", "OK"),
  ]);

  assertEquals(combinado.estado, "OK");
  assertEquals(combinado.resultadosConDatos.length, 2);
  assertEquals(combinado.dominiosSinDatos, []);
});

Deno.test("un plan vacío es un error de contrato", () => {
  assertThrows(
    () => combinarResultadosDominios([]),
    Error,
    "al menos un dominio",
  );
});
