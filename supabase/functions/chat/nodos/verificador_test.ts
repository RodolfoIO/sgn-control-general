import { assert, assertEquals } from "@std/assert";
import { ejecutarFlujo } from "../flujo/ejecutor.ts";
import { crearGrafoAsistente } from "../flujo/transiciones.ts";
import { agenteFalso, crearCtx, estadoDe, nodosFalsos, sobre } from "../flujo/dobles_prueba.ts";
import type { Notificador, ResultadoDominio } from "../flujo/types.ts";
import { crearProveedorFake } from "../providers/fake.ts";
import {
  MOTIVO_CIFRAS_NO_ENCONTRADAS,
  MOTIVO_SIN_ANALISIS,
  nodoVerificador,
  verificacionFallida,
} from "./verificador.ts";

const ok = (filas: ResultadoDominio["filas"], estado: ResultadoDominio["estado"] = "OK") => ({
  dominio: "inventario" as const,
  estado,
  sql: "select 1",
  vistas: [],
  filas,
  mensaje: "",
  faltante: null,
});

// --- Nodo aislado ------------------------------------------------------------------------

Deno.test("verificador: cifras presentes → verificacion ok y limpia motivo", async () => {
  const p = await nodoVerificador(
    estadoDe({
      motivo: `${MOTIVO_CIFRAS_NO_ENCONTRADAS}: 1`,
      verificacion: { ok: false, no_encontradas: [1] },
      resultados: [ok([{ total: 143 }])],
      analisis: { respuesta: "Hay 143 bienes.", cifras_usadas: [143] },
    }),
    crearCtx(),
  );
  assertEquals(p, { verificacion: { ok: true, no_encontradas: [] }, motivo: null });
});

Deno.test("verificador: cifra inventada → verificacion con no_encontradas y sin respuesta", async () => {
  const p = await nodoVerificador(
    estadoDe({
      resultados: [ok([{ total: 143 }])],
      analisis: { respuesta: "Hay 150 bienes.", cifras_usadas: [] },
      respuesta: "texto previo",
    }),
    crearCtx(),
  );
  assertEquals(p, {
    verificacion: { ok: false, no_encontradas: [150] },
    motivo: `${MOTIVO_CIFRAS_NO_ENCONTRADAS}: 150`,
    respuesta: null,
  });
  assert(verificacionFallida(estadoDe({ verificacion: p.verificacion })));
  // La decisión ya no depende de `motivo`: un motivo parecido sin verificación no es fallo.
  assert(!verificacionFallida(estadoDe({ motivo: p.motivo })));
});

Deno.test("verificador: solo usa filas de dominios OK; sin análisis falla", async () => {
  const p = await nodoVerificador(
    estadoDe({
      resultados: [ok([{ total: 143 }], "SIN_DATOS")],
      analisis: { respuesta: "Hay 143 bienes.", cifras_usadas: [] },
    }),
    crearCtx(),
  );
  assertEquals(p.verificacion, { ok: false, no_encontradas: [143] });
  const sin = await nodoVerificador(estadoDe(), crearCtx());
  assertEquals(sin.verificacion, { ok: false, no_encontradas: [] });
  assertEquals(sin.motivo, MOTIVO_SIN_ANALISIS);
});

// --- Integración con el ejecutor: el único ciclo del grafo --------------------------------

const P = "¿Cuántos bienes tiene el Estadio San Marcos?";
const analista = (respuesta: string, cifras_usadas: number[]) =>
  sobre({ respuesta, cifras_usadas });

async function correr(respuestasAnalista: unknown[]) {
  const llm = crearProveedorFake({
    escenarios: [{
      pregunta: P,
      respuestas: {
        orquestador: sobre({ dominios: ["inventario"], requiere_analisis: true }),
        analista: respuestasAnalista,
      },
    }],
  });
  const ctx = crearCtx({ llm, rpc: { inventario: [{ total: 143 }] } });
  const avisos: string[] = [];
  const notificador: Notificador = {
    notificarEscalamiento: (a) => Promise.resolve(void avisos.push(a.motivo)),
  };
  const grafo = crearGrafoAsistente({
    nodos: nodosFalsos,
    agentesDominio: { inventario: agenteFalso("inventario") },
  });
  const fin = await ejecutarFlujo(estadoDe({ pregunta: P }), ctx, grafo, { notificador });
  return { fin, llm, ctx, avisos };
}

Deno.test("integración: el analista inventa dos veces → regenera una vez → ESCALAR", async () => {
  const { fin, llm, ctx, avisos } = await correr([analista("Tiene 150 bienes.", [150])]);
  assertEquals(fin.estado, "ESCALAR");
  assertEquals(llm.llamadas.filter((l) => l.agente === "analista").length, 2);
  assertEquals([fin.intentos.analista, fin.intentos.verificador], [2, 2]);
  assertEquals(fin.verificacion, { ok: false, no_encontradas: [150] });
  assert(fin.motivo?.startsWith(MOTIVO_CIFRAS_NO_ENCONTRADAS));
  assert(!fin.respuesta?.includes("150"), "la cifra inventada nunca llega al usuario");
  assert(!llm.llamadas.some((l) => l.agente === "comunicacion_salida"));
  assertEquals(avisos, [`${MOTIVO_CIFRAS_NO_ENCONTRADAS}: #`]);
  assertEquals(ctx.filas.at(-1)?.agente, "flujo");
});

Deno.test("integración: inventa la primera vez y acierta en la segunda → OK", async () => {
  const { fin, llm } = await correr([
    analista("Tiene 150 bienes.", [150]),
    analista("Tiene 143 bienes.", [143]),
  ]);
  assertEquals(fin.estado, "OK");
  assertEquals(fin.respuesta, "Tiene 143 bienes.");
  assertEquals(fin.motivo, null);
  assertEquals(fin.verificacion, { ok: true, no_encontradas: [] });
  assertEquals(llm.llamadas.filter((l) => l.agente === "analista").length, 2);
});
