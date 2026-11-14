import { assertEquals, assertRejects } from "@std/assert";
import { CONFIG_POR_DEFECTO } from "../../config.ts";
import { crearProveedorFake } from "../../providers/fake.ts";
import { ErrorProveedor } from "../../providers/types.ts";
import { crearRegistradorMemoria } from "../../bitacora/memoria.ts";
import { estadoInicial } from "../../flujo/types.ts";
import { nodoEco } from "./nodo.ts";

const ctx = (llm = crearProveedorFake()) => ({
  llm,
  rpc: { ejecutar: () => Promise.resolve([]) },
  bitacora: crearRegistradorMemoria(),
  config: CONFIG_POR_DEFECTO,
});

const inicial = (pregunta: string) =>
  estadoInicial({ trace_id: "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b", pregunta, historial: [] });

Deno.test("nodo eco: devuelve OK y la respuesta del escenario", async () => {
  const llm = crearProveedorFake();
  const parcial = await nodoEco(inicial("eco: hola asistente"), ctx(llm));
  assertEquals(parcial, { estado: "OK", respuesta: "eco: hola asistente" });
  assertEquals(llm.llamadas, [{
    agente: "eco",
    claveEscenario: "eco: hola asistente",
    entrada: "eco: hola asistente",
  }]);
});

Deno.test("nodo eco: sin escenario repite la entrada (respuesta genérica)", async () => {
  const parcial = await nodoEco(inicial("otra cosa"), ctx(crearProveedorFake({ escenarios: [] })));
  assertEquals(parcial.respuesta, "otra cosa");
});

Deno.test("nodo eco: no captura ErrorProveedor", async () => {
  const llm = crearProveedorFake({
    escenarios: [{ pregunta: "x", respuestas: { eco: { __error__: "timeout" } } }],
  });
  await assertRejects(() => nodoEco(inicial("x"), ctx(llm)), ErrorProveedor);
});
