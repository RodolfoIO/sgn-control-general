// F6-B1: cada rechazo (prefiltro de temas denegados o decisión del modelo) deja en la bitácora
// una fila con estado RECHAZADO y el motivo. Se prueba con el ejecutor real, el grafo real
// (`crearGrafoAsistente`) y un registrador en memoria (el mismo que enmascara en producción).

import { assert, assertEquals } from "@std/assert";
import { analista } from "../agents/analista/nodo.ts";
import { comunicacionEntrada } from "../agents/comunicacion/nodo.ts";
import { comunicacionSalida } from "../agents/comunicacion-salida/nodo.ts";
import { orquestador } from "../agents/orquestador/nodo.ts";
import { crearRegistradorMemoria } from "../bitacora/memoria.ts";
import { agenteFalso, crearCtx, estadoDe, sobre } from "../flujo/dobles_prueba.ts";
import { ejecutarFlujo } from "../flujo/ejecutor.ts";
import { crearGrafoAsistente } from "../flujo/transiciones.ts";
import { crearProveedorFake, type Escenario } from "../providers/fake.ts";
import { detectarTemaDenegado, TEMAS_DENEGADOS } from "./temas-denegados.ts";

const grafo = crearGrafoAsistente({
  nodos: {
    comunicacion_entrada: comunicacionEntrada,
    orquestador,
    analista,
    comunicacion_salida: comunicacionSalida,
  },
  agentesDominio: { inventario: agenteFalso("inventario") },
});

async function correr(pregunta: string, escenarios: Escenario[] = []) {
  const llm = crearProveedorFake({ escenarios });
  const bitacora = crearRegistradorMemoria();
  const ctx = { ...crearCtx({ llm }), bitacora };
  const fin = await ejecutarFlujo(estadoDe({ pregunta }), ctx, grafo);
  return { fin, filas: bitacora.filas, llamadas: llm.llamadas };
}

const motivoDe = (salida: string | null) =>
  (JSON.parse(salida ?? "{}") as { motivo?: string }).motivo;

Deno.test("bitácora: cada tema denegado por prefiltro deja una fila RECHAZADO con su motivo", async () => {
  for (const tema of TEMAS_DENEGADOS.temas) {
    // Una pregunta por tema construida con su primera palabra clave.
    const pregunta = `Necesito ${tema.palabras_clave[0]} por favor`;
    assertEquals(detectarTemaDenegado(pregunta)?.id, tema.id, pregunta);
    const { fin, filas, llamadas } = await correr(pregunta);
    assertEquals([fin.estado, fin.motivo], ["FUERA_DE_ALCANCE", `tema_denegado:${tema.id}`]);
    assertEquals(fin.respuesta, tema.respuesta);
    assertEquals(llamadas.length, 0, `${tema.id}: el prefiltro no llama al modelo`);
    assertEquals(filas.length, 1, tema.id);
    const [fila] = filas;
    assertEquals([fila.agente, fila.estado, fila.proveedor], [
      "comunicacion_entrada",
      "RECHAZADO",
      "ninguno",
    ]);
    assertEquals(motivoDe(fila.salida), `tema_denegado:${tema.id}`);
  }
});

Deno.test("bitácora: rechazo decidido por el modelo → fila RECHAZADO con el motivo del modelo", async () => {
  const pregunta = "¿Cuánto gana el encargado del Estadio Petén?"; // sin palabra clave
  assertEquals(detectarTemaDenegado(pregunta), null);
  const { fin, filas, llamadas } = await correr(pregunta, [{
    pregunta,
    respuestas: {
      comunicacion_entrada: sobre(
        {
          en_alcance: false,
          motivo: "tema_denegado:rrhh_datos_personales",
          pregunta_normalizada: "",
        },
        { mensaje: "No puedo consultar salarios." },
      ),
    },
  }]);
  assertEquals([fin.estado, fin.motivo], [
    "FUERA_DE_ALCANCE",
    "tema_denegado:rrhh_datos_personales",
  ]);
  assertEquals(llamadas.map((l) => l.agente), ["comunicacion_entrada"]);
  assertEquals(filas.map((f) => [f.agente, f.estado, f.proveedor]), [
    ["comunicacion_entrada", "RECHAZADO", "fake"],
  ]);
  assertEquals(motivoDe(filas[0].salida), "tema_denegado:rrhh_datos_personales");
  assert(filas[0].tokens_entrada !== null, "con modelo se registran tokens");
});

Deno.test("bitácora: el modelo sin motivo → RECHAZADO con motivo por defecto", async () => {
  const pregunta = "¿Quién ganó el clásico?";
  const { filas } = await correr(pregunta, [{
    pregunta,
    respuestas: {
      comunicacion_entrada: sobre({ en_alcance: false, motivo: "", pregunta_normalizada: "" }),
    },
  }]);
  assertEquals(filas[0].estado, "RECHAZADO");
  assertEquals(motivoDe(filas[0].salida), "fuera_de_alcance");
});

Deno.test("bitácora: los ejemplos con palabra clave cortan en el prefiltro con su propio tema", () => {
  // Los ejemplos son para el modelo; los que además tienen palabra clave deben cortar con el
  // tema correcto (si cortaran con otro, el motivo de la bitácora sería engañoso).
  for (const tema of TEMAS_DENEGADOS.temas) {
    for (const ejemplo of tema.ejemplos) {
      const corte = detectarTemaDenegado(ejemplo);
      if (corte) assertEquals(corte.id, tema.id, ejemplo);
    }
  }
});
