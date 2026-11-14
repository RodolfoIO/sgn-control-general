import { assert, assertEquals, assertRejects, assertStringIncludes } from "@std/assert";
import type { Dominio, EstadoAgente } from "../../contract.ts";
import type { ResultadoDominio } from "../../flujo/types.ts";
import { ErrorProveedor } from "../../providers/types.ts";
import { crearContextoPrueba, estadoPrueba, sobre } from "../comun/contexto_prueba.ts";
import {
  AGENTE_COMUNICACION_SALIDA,
  asegurarNotaSinDatos,
  comunicacionSalida,
  construirEntradaSalida,
  MAX_FILAS_SALIDA,
  SISTEMA_COMUNICACION_SALIDA,
} from "./nodo.ts";

function resultado(
  dominio: Dominio,
  estado: EstadoAgente,
  filas: Record<string, unknown>[] = [],
): ResultadoDominio {
  return { dominio, estado, sql: null, vistas: [], filas, mensaje: "", faltante: null };
}

const escenario = (pregunta: string, respuesta: unknown) => ({
  pregunta,
  respuestas: { [AGENTE_COMUNICACION_SALIDA]: respuesta },
});

const formateada = (texto: string) => sobre("OK", { respuesta_formateada: texto });

Deno.test("salida: devuelve la respuesta formateada por el modelo", async () => {
  const p = "¿Cuántos bienes tiene el Estadio San Marcos?";
  const { ctx } = crearContextoPrueba([
    escenario(p, formateada("El Estadio San Marcos tiene 61 bienes.")),
  ]);
  const r = await comunicacionSalida(
    estadoPrueba(p, {
      resultados: [resultado("inventario", "OK", [{ total: 61 }])],
      analisis: { respuesta: "Tiene 61 bienes.", cifras_usadas: [61] },
    }),
    ctx,
  );
  assertEquals(r, { respuesta: "El Estadio San Marcos tiene 61 bienes." });
});

Deno.test("salida: añade la nota de dominios sin datos si el modelo la omite", async () => {
  const p = "¿Ingresos y eventos de la Región Oriente en 2026?";
  const { ctx } = crearContextoPrueba([escenario(p, formateada("Ingresaron 365 personas."))]);
  const r = await comunicacionSalida(
    estadoPrueba(p, {
      resultados: [
        resultado("ingresos", "OK", [{ total: 365 }]),
        resultado("eventos", "SIN_DATOS"),
      ],
      analisis: { respuesta: "Ingresaron 365 personas.", cifras_usadas: [365] },
    }),
    ctx,
  );
  assertStringIncludes(r.respuesta ?? "", "Ingresaron 365 personas.");
  assertStringIncludes(r.respuesta ?? "", "No se encontraron datos de eventos para esta consulta.");
});

Deno.test("salida: no duplica la nota si el modelo ya nombró el dominio", () => {
  const t = "Ingresaron 365 personas. No hubo Eventos registrados.";
  assertEquals(asegurarNotaSinDatos(t, ["eventos"]), t);
  assertEquals(asegurarNotaSinDatos("x", []), "x");
  assertStringIncludes(
    asegurarNotaSinDatos("x", ["inventario", "eventos"]),
    "No se encontraron datos de inventario y eventos",
  );
});

Deno.test("salida: estado no OK o texto vacío → usa el borrador del analista", async () => {
  const p = "p1";
  const { ctx } = crearContextoPrueba([
    escenario(p, sobre("ESCALAR", { respuesta_formateada: "" }, "no pude")),
  ]);
  const r = await comunicacionSalida(
    estadoPrueba(p, {
      resultados: [resultado("eventos", "OK", [{ n: 3 }])],
      analisis: { respuesta: "Hubo 3 eventos.", cifras_usadas: [3] },
    }),
    ctx,
  );
  assertEquals(r.respuesta, "Hubo 3 eventos.");
});

Deno.test("salida: con analisis envía el borrador, no las filas", () => {
  const e = construirEntradaSalida(
    estadoPrueba("p", {
      resultados: [resultado("inventario", "OK", [{ secreto: "fila-cruda" }])],
      analisis: { respuesta: "Tiene 61 bienes.", cifras_usadas: [61] },
    }),
  );
  assertStringIncludes(e, "<<<RESPUESTA_BORRADOR\nTiene 61 bienes.\nRESPUESTA_BORRADOR>>>");
  assert(!e.includes("fila-cruda"));
  assertStringIncludes(e, "DOMINIOS SIN DATOS: ninguno");
});

Deno.test("salida: sin analisis arma la entrada con dominio, n filas y primeras filas", () => {
  const filas = Array.from({ length: 30 }, (_, i) => ({ correlativo: `V-${i}` }));
  const e = construirEntradaSalida(
    estadoPrueba("p", {
      resultados: [resultado("inventario", "OK", filas), resultado("eventos", "SIN_DATOS")],
    }),
  );
  assertStringIncludes(e, "## Dominio: inventario");
  assertStringIncludes(e, `Filas totales: 30. Se muestran las primeras ${MAX_FILAS_SALIDA}.`);
  assertStringIncludes(e, '"V-19"');
  assert(!e.includes('"V-20"'));
  assertStringIncludes(e, "<<<DATOS_NO_CONFIABLES dominio=inventario");
  assertStringIncludes(e, "DOMINIOS SIN DATOS: eventos");
});

Deno.test("salida: pasa agente, claveEscenario y prompt estable", async () => {
  const { ctx, llamadas } = crearContextoPrueba();
  const est = (p: string) =>
    estadoPrueba(p, { analisis: { respuesta: `r ${p}`, cifras_usadas: [] } });
  await comunicacionSalida(est("pregunta A"), ctx);
  await comunicacionSalida(est("pregunta B"), ctx);
  assertEquals(llamadas[0].agente, "comunicacion_salida");
  assertEquals(llamadas[0].claveEscenario, "pregunta A");
  assertEquals(llamadas[0].sistema, llamadas[1].sistema);
  assertEquals(llamadas[0].sistema, SISTEMA_COMUNICACION_SALIDA);
  assert(!SISTEMA_COMUNICACION_SALIDA.includes("pregunta A"));
  assertEquals(llamadas[0].modelo, ctx.config.comunicacion.modelo);
});

Deno.test("salida: ErrorProveedor se propaga", async () => {
  const p = "p";
  const { ctx } = crearContextoPrueba([escenario(p, { __error__: "http" })]);
  const e = await assertRejects(() => comunicacionSalida(estadoPrueba(p), ctx), ErrorProveedor);
  assertEquals(e.tipo, "http");
});
