// Pruebas de la selección determinista de escenario y de la interpolación de cifras del fake.

import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { analistaSchema, comunicacionSalidaSchema } from "../contract.ts";
import { delimitarFilas, delimitarTexto } from "../agents/comun/delimitar.ts";
import { claveDePregunta, crearProveedorFake, indexarEscenarios } from "./fake.ts";
import {
  extraerBorrador,
  extraerFilasDeEntrada,
  formatearMiles,
  interpolar,
} from "./fake/interpolar.ts";
import { ErrorProveedor } from "./types.ts";

const sobreAnalista = (respuesta: string, cifras: number[] = []) => ({
  estado: "OK",
  datos: { respuesta, cifras_usadas: cifras },
  mensaje: "m",
  faltante: null,
});

const llamadaAnalista = (entrada: string, claveEscenario = "¿Cuántos?") => ({
  agente: "analista",
  modelo: "m",
  esfuerzo: "none" as const,
  maxTokensSalida: 100,
  sistema: "s",
  entrada,
  esquema: analistaSchema,
  claveEscenario,
});

const entradaConFilas = (filas: Record<string, unknown>[], dominio = "ingresos") =>
  `PREGUNTA...\n\n## Dominio: ${dominio}\n${
    delimitarFilas(filas, { atributos: { dominio, filas: filas.length } })
  }`;

Deno.test("fake: claveDePregunta ignora mayúsculas, tildes, signos y espacios", () => {
  const a = claveDePregunta("¿Cuántas  personas ingresaron en 2026?");
  assertEquals(a, "cuantas personas ingresaron en 2026");
  assertEquals(claveDePregunta("cuantas PERSONAS ingresaron en 2026"), a);
  assertEquals(claveDePregunta("  ¡Cuántas personas ingresaron en 2026!  "), a);
  // Números y palabras distintas siguen siendo preguntas distintas.
  assertEquals(claveDePregunta("¿Cuántas personas ingresaron en 2025?") === a, false);
});

Deno.test("fake: dos escenarios con la misma pregunta (salvo tildes) fallan al cargar", () => {
  const e = (pregunta: string) => ({ pregunta, respuestas: {} });
  assertThrows(
    () => indexarEscenarios([e("¿Cuántos bienes hay?"), e("cuantos bienes hay")]),
    Error,
    "misma pregunta",
  );
  assertEquals(indexarEscenarios([e("a"), e("b")]).size, 2);
});

Deno.test("interpolar: resuelve filas, formato de miles, conteo de filas y borrador", () => {
  const filas = {
    ingresos: [{ total_personas: 1332847, instalacion: "Palacio", valor: 3181688.82 }, {
      total_personas: 5,
    }],
  };
  const r = interpolar(
    "Hay {{ingresos.0.total_personas|miles}} en {{ingresos.0.instalacion}} (Q{{ingresos.0.valor|miles}}), " +
      "{{ingresos.n}} filas; antes: {{borrador}}",
    { filas, borrador: "texto previo" },
  );
  assertEquals(
    r.texto,
    "Hay 1,332,847 en Palacio (Q3,181,688.82), 2 filas; antes: texto previo",
  );
  assertEquals(r.numeros, [1332847, 3181688.82, 2]);
  assertEquals(formatearMiles(999), "999");
  assertEquals(formatearMiles(1000), "1,000");
});

Deno.test("interpolar: un marcador sin dominio, fila o columna lanza error claro (no inventa cifras)", () => {
  const contexto = { filas: { ingresos: [{ a: 1 }] }, borrador: null };
  assertThrows(() => interpolar("{{eventos.0.a}}", contexto), Error, "no trae filas de eventos");
  assertThrows(() => interpolar("{{ingresos.3.a}}", contexto), Error, "no hay fila 3");
  assertThrows(() => interpolar("{{ingresos.0.b}}", contexto), Error, "no hay columna b");
  assertThrows(() => interpolar("{{ingresos.a}}", contexto), Error, "forma inválida");
  assertThrows(() => interpolar("{{borrador}}", contexto), Error, "sin borrador");
});

Deno.test("interpolar: lee las filas y el borrador del formato real de delimitar.ts", () => {
  const filas = [{ x: 1 }, { x: 2, t: "con «comillas» y\nsalto" }];
  const entrada = `${entradaConFilas(filas)}\n\n${
    delimitarTexto("RESPUESTA_BORRADOR", "borrador 7")
  }`;
  assertEquals(extraerFilasDeEntrada(entrada).ingresos, filas);
  assertEquals(extraerBorrador(entrada), "borrador 7");
  assertEquals(extraerFilasDeEntrada("sin bloques"), {});
  assertEquals(extraerBorrador("sin bloques"), null);
});

Deno.test("fake: el analista usa las cifras de las filas recibidas y las declara en cifras_usadas", async () => {
  const llm = crearProveedorFake({
    escenarios: [{
      pregunta: "¿Cuántos?",
      respuestas: {
        analista: sobreAnalista("Hay {{ingresos.0.total}} personas.", [999999]),
      },
    }],
  });
  for (const total of [10, 20]) {
    const r = await llm.generar(llamadaAnalista(entradaConFilas([{ total }])));
    assertEquals(r.salida.datos.respuesta, `Hay ${total} personas.`);
    // La cifra fija del escenario (999999) se descarta: manda lo que salió de las filas.
    assertEquals(r.salida.datos.cifras_usadas, [total]);
  }
});

Deno.test("fake: el texto con marcadores se resuelve sobre una copia y el escenario no se muta", async () => {
  const definido = sobreAnalista("Hay {{ingresos.0.total}}.", [1]);
  const llm = crearProveedorFake({
    escenarios: [{ pregunta: "¿Cuántos?", respuestas: { analista: definido } }],
  });
  await llm.generar(llamadaAnalista(entradaConFilas([{ total: 7 }])));
  assertEquals(definido.datos.respuesta, "Hay {{ingresos.0.total}}.");
  assertEquals(definido.datos.cifras_usadas, [1]);
});

Deno.test("fake: sin marcadores el escenario se devuelve tal cual (compatibilidad con los escenarios fijos)", async () => {
  const llm = crearProveedorFake({
    escenarios: [{
      pregunta: "¿Cuántos?",
      respuestas: { analista: sobreAnalista("Hay 800.", [800]) },
    }],
  });
  const r = await llm.generar(llamadaAnalista("sin filas"));
  assertEquals(r.salida.datos, { respuesta: "Hay 800.", cifras_usadas: [800] });
});

Deno.test("fake: un marcador que no se puede resolver se reporta como salida_invalida", async () => {
  const llm = crearProveedorFake({
    escenarios: [{
      pregunta: "¿Cuántos?",
      respuestas: { analista: sobreAnalista("Hay {{eventos.0.total}}.") },
    }],
  });
  const e = await assertRejects(
    () => llm.generar(llamadaAnalista(entradaConFilas([{ total: 7 }]))),
    ErrorProveedor,
  );
  assertEquals(e.tipo, "salida_invalida");
});

Deno.test("fake: la comunicación de salida resuelve {{borrador}} y filas; otros agentes no interpolan", async () => {
  const llm = crearProveedorFake({
    escenarios: [{
      pregunta: "¿Cuántos?",
      respuestas: {
        comunicacion_salida: {
          estado: "OK",
          datos: { respuesta_formateada: "Resumen: {{borrador}}" },
          mensaje: "m",
          faltante: null,
        },
        orquestador: {
          estado: "OK",
          datos: { dominios: ["inventario"], requiere_analisis: false },
          mensaje: "{{no se toca}}",
          faltante: null,
        },
      },
    }],
  });
  const entrada = delimitarTexto("RESPUESTA_BORRADOR", "Hay 3 bienes.");
  const r = await llm.generar({
    ...llamadaAnalista(entrada),
    agente: "comunicacion_salida",
    esquema: comunicacionSalidaSchema,
  });
  assertEquals(r.salida.datos.respuesta_formateada, "Resumen: Hay 3 bienes.");
});
