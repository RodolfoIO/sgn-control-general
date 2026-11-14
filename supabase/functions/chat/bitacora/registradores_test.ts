import { assert, assertEquals } from "@std/assert";
import type { FilaBitacora } from "../contract.ts";
import { crearRegistradorConsola } from "./consola.ts";
import { crearRegistradorMemoria } from "./memoria.ts";
import { type ClienteConRpc, crearRegistradorRpc, RPC_REGISTRAR } from "./rpc.ts";

const fila: FilaBitacora = {
  trace_id: "6f1c2b9e-3a4d-4e5f-8a7b-9c0d1e2f3a4b",
  agente: "eco",
  proveedor: "fake",
  modelo: "gpt-6-luna",
  esfuerzo: "none",
  inicio: "2026-11-13T10:00:00.000Z",
  fin: "2026-11-13T10:00:00.250Z",
  entrada: "eco: mi correo es ana@cdag.gt",
  salida: '{"estado":"OK"}',
  estado: "OK",
  herramientas: null,
  tokens_entrada: 12,
  tokens_cache: 0,
  tokens_salida: 7,
  tokens_razonamiento: 0,
  respuesta_id: "fake_1",
  error: null,
};

/** Doble mínimo de SupabaseClient.rpc. */
function clienteRpc(comportamiento: "ok" | "error" | "lanza") {
  const llamadas: { fn: string; args: unknown }[] = [];
  const cliente = {
    rpc(fn: string, args: unknown) {
      llamadas.push({ fn, args });
      if (comportamiento === "lanza") return Promise.reject(new Error("red caída"));
      return Promise.resolve({
        data: null,
        error: comportamiento === "error" ? { message: "function does not exist" } : null,
      });
    },
  } as unknown as ClienteConRpc;
  return { cliente, llamadas };
}

Deno.test("registrador memoria: guarda la fila enmascarada", async () => {
  const r = crearRegistradorMemoria();
  await r.registrar(fila);
  assertEquals(r.filas.length, 1);
  assertEquals(r.filas[0].entrada, "eco: mi correo es [CORREO]");
  assertEquals(r.filas[0].tokens_entrada, 12);
});

Deno.test("registrador consola: escribe una línea JSON enmascarada", async () => {
  const lineas: string[] = [];
  await crearRegistradorConsola((l) => lineas.push(l)).registrar(fila);
  assertEquals(lineas.length, 1);
  const obj = JSON.parse(lineas[0]);
  assertEquals(obj.tipo, "bitacora_agente");
  assertEquals(obj.trace_id, fila.trace_id);
  assertEquals(obj.entrada, "eco: mi correo es [CORREO]");
});

Deno.test("registrador rpc: llama a agentes_registrar_ejecucion con p_fila enmascarada", async () => {
  const { cliente, llamadas } = clienteRpc("ok");
  const lineas: string[] = [];
  await crearRegistradorRpc(cliente, { escribir: (l) => lineas.push(l) }).registrar(fila);
  assertEquals(llamadas.length, 1);
  assertEquals(llamadas[0].fn, RPC_REGISTRAR);
  const { p_fila } = llamadas[0].args as { p_fila: FilaBitacora };
  assertEquals(p_fila.entrada, "eco: mi correo es [CORREO]");
  assertEquals(p_fila.tokens_salida, 7);
  assertEquals(lineas.length, 0);
});

for (const caso of ["error", "lanza"] as const) {
  Deno.test(`registrador rpc: si la RPC ${caso}, no rompe y cae a consola`, async () => {
    const { cliente } = clienteRpc(caso);
    const lineas: string[] = [];
    await crearRegistradorRpc(cliente, { escribir: (l) => lineas.push(l) }).registrar(fila);
    assertEquals(lineas.length, 2);
    const aviso = JSON.parse(lineas[0]);
    assertEquals(aviso.tipo, "bitacora_rpc_fallo");
    assert(typeof aviso.motivo === "string" && aviso.motivo.length > 0);
    const respaldo = JSON.parse(lineas[1]);
    assertEquals(respaldo.tipo, "bitacora_agente");
    assertEquals(respaldo.entrada, "eco: mi correo es [CORREO]");
  });
}
