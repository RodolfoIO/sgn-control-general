// Registrador real: escribe en `agentes.agent_execution_log` vía
// `public.agentes_registrar_ejecucion()` (SECURITY DEFINER), con el cliente del usuario.
//
// PROVISIONAL(F2-A1): se supone la firma `public.agentes_registrar_ejecucion(p_fila jsonb)`,
// con `p_fila` igual a `FilaBitacora` (contract.ts) y `usuario_id` tomado de `auth.uid()`
// dentro de la función. Si Rodolfo la define con columnas sueltas (p_trace_id, p_agente,
// ...), basta con cambiar `parametros()` abajo.
//
// Nunca rompe la respuesta: si la RPC falla (o lanza), avisa por consola y escribe la
// fila con el registrador de consola.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { FilaBitacora } from "../contract.ts";
import type { Registrador } from "../flujo/types.ts";
import { crearRegistradorConsola, type Escritor } from "./consola.ts";
import { enmascararFila } from "./enmascarar.ts";

export const RPC_REGISTRAR = "agentes_registrar_ejecucion";

/** Forma mínima del cliente que se usa (permite un doble en las pruebas). */
export type ClienteConRpc = Pick<SupabaseClient, "rpc">;

function parametros(fila: FilaBitacora): Record<string, unknown> {
  return { p_fila: fila };
}

export function crearRegistradorRpc(
  cliente: ClienteConRpc,
  opciones: { escribir?: Escritor } = {},
): Registrador {
  const respaldo = crearRegistradorConsola(opciones.escribir);
  const avisar = opciones.escribir ?? ((linea: string) => console.error(linea));
  const fallo = (trace_id: string, motivo: string) =>
    avisar(JSON.stringify({ tipo: "bitacora_rpc_fallo", trace_id, motivo }));

  return {
    async registrar(fila: FilaBitacora) {
      const segura = enmascararFila(fila);
      try {
        const { error } = await cliente.rpc(RPC_REGISTRAR, parametros(segura));
        if (!error) return;
        fallo(fila.trace_id, error.message);
      } catch (e) {
        fallo(fila.trace_id, e instanceof Error ? e.message : String(e));
      }
      await respaldo.registrar(segura);
    },
  };
}
