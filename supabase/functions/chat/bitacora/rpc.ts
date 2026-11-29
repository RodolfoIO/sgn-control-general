// Registrador real: escribe en `agentes.agent_execution_log` vía
// `public.agentes_registrar_ejecucion(...)` (migración 20261115100000, carril A).
//
// La función es SECURITY DEFINER y solo `service_role` tiene EXECUTE: el cliente que recibe
// este registrador debe llevar la llave de servicio (ver index.ts). Por eso el registrador se
// crea por petición con el `usuario_id` ya verificado del JWT: los nodos no lo conocen y
// nunca lo eligen.
//
// Nunca rompe la respuesta: si la fila no cumple el contrato o la RPC falla (o lanza), avisa
// por consola y escribe la fila con el registrador de consola.

import type { SupabaseClient } from "@supabase/supabase-js";
import { bitacoraEjecucionSchema } from "../contract.ts";
import type { BitacoraEjecucion, RegistroEjecucion } from "../contract.ts";
import type { Registrador } from "../flujo/types.ts";
import { crearRegistradorConsola, type Escritor } from "./consola.ts";
import { enmascararFila } from "./enmascarar.ts";

export const RPC_REGISTRAR = "agentes_registrar_ejecucion";

/** Forma mínima del cliente que se usa (permite un doble en las pruebas). */
export type ClienteConRpc = Pick<SupabaseClient, "rpc">;

/** Parámetros con nombre de la función SQL: una columna por parámetro `p_<columna>`. */
export function parametros(fila: BitacoraEjecucion): Record<string, unknown> {
  return {
    p_trace_id: fila.trace_id,
    p_usuario_id: fila.usuario_id,
    p_agente: fila.agente,
    p_proveedor: fila.proveedor,
    p_modelo: fila.modelo,
    p_esfuerzo: fila.esfuerzo,
    p_inicio: fila.inicio,
    p_fin: fila.fin,
    p_entrada: fila.entrada,
    p_salida: fila.salida,
    p_estado: fila.estado,
    p_herramientas: fila.herramientas ?? null,
    p_tokens_entrada: fila.tokens_entrada,
    p_tokens_cache: fila.tokens_cache,
    p_tokens_salida: fila.tokens_salida,
    p_tokens_razonamiento: fila.tokens_razonamiento,
    p_respuesta_id: fila.respuesta_id,
    p_error: fila.error,
  };
}

export interface OpcionesRegistradorRpc {
  /** Usuario verificado del JWT de la petición. */
  usuarioId: string;
  escribir?: Escritor;
}

export function crearRegistradorRpc(
  cliente: ClienteConRpc,
  opciones: OpcionesRegistradorRpc,
): Registrador {
  const respaldo = crearRegistradorConsola(opciones.escribir);
  const avisar = opciones.escribir ?? ((linea: string) => console.error(linea));
  const fallo = (trace_id: string, motivo: string) =>
    avisar(JSON.stringify({ tipo: "bitacora_rpc_fallo", trace_id, motivo }));

  return {
    async registrar(fila: RegistroEjecucion) {
      const segura = enmascararFila(fila);
      const completa = bitacoraEjecucionSchema.safeParse({
        ...segura,
        usuario_id: opciones.usuarioId,
      });
      if (!completa.success) {
        fallo(fila.trace_id, `fila fuera de contrato: ${completa.error.message}`);
        await respaldo.registrar(segura);
        return;
      }
      try {
        const { error } = await cliente.rpc(RPC_REGISTRAR, parametros(completa.data));
        if (!error) return;
        fallo(fila.trace_id, error.message);
      } catch (e) {
        fallo(fila.trace_id, e instanceof Error ? e.message : String(e));
      }
      await respaldo.registrar(segura);
    },
  };
}
