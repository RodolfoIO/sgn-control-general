// Cliente real de la RPC de consulta (tarea F4-B3).
//
// Llama a `public.agentes_ejecutar_consulta` con el JWT del usuario (nunca service role),
// así la RLS de las vistas `agentes.*` filtra por el alcance de quien pregunta.
//
// PROVISIONAL(F4-A3): se suponen
//   - parámetros con nombre `dominio` y `sql` (`agentes_ejecutar_consulta(dominio text, sql text)`,
//     como en contract.ts);
//   - retorno `jsonb` con un arreglo de filas (`coalesce(jsonb_agg(t), '[]')`), validado con
//     `RpcEjecutarConsultaResponse`;
//   - errores según `datos/errores.ts` (57014 timeout, 42501 permiso, 42601/P0001/25006 SQL).
// Si Rodolfo usa `p_dominio`/`p_sql` o devuelve `setof jsonb`, solo cambia este archivo.

import type { ClienteRPC } from "../flujo/types.ts";
import { crearClienteSupabase } from "./supabase.ts";
import { clasificarError, ErrorConsulta } from "./errores.ts";
import { dominioSchema, rpcEjecutarConsultaResponseSchema } from "../contract.ts";

export const RPC_CONSULTA = "agentes_ejecutar_consulta";

/** Tiempo máximo del lado del cliente; la base debe cortar antes con su statement_timeout. */
export const TIMEOUT_CLIENTE_MS = 15_000;

export interface OpcionesClienteRpc {
  url: string;
  anonKey: string;
  /** JWT del usuario que pregunta. */
  jwt: string;
  timeoutMs?: number;
  /** `fetch` inyectable para pruebas sin red. */
  fetch?: typeof fetch;
}

export function crearClienteRpc(opciones: OpcionesClienteRpc): ClienteRPC {
  const cliente = crearClienteSupabase(opciones);
  const timeoutMs = opciones.timeoutMs ?? TIMEOUT_CLIENTE_MS;

  return {
    async ejecutar(dominio, sql) {
      if (!dominioSchema.safeParse(dominio).success) {
        throw new ErrorConsulta("dominio_invalido", `dominio fuera del catálogo: ${dominio}`);
      }

      let respuesta;
      try {
        respuesta = await cliente
          .rpc(RPC_CONSULTA, { dominio, sql })
          .abortSignal(AbortSignal.timeout(timeoutMs));
      } catch (e) {
        const mensaje = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
        throw new ErrorConsulta(clasificarError({ message: mensaje }), mensaje);
      }

      const { data, error, status } = respuesta;
      if (error) {
        throw new ErrorConsulta(clasificarError(error, status), error.message, {
          codigo: error.code,
          status,
        });
      }
      const filas = rpcEjecutarConsultaResponseSchema.safeParse(data);
      if (!filas.success) {
        throw new ErrorConsulta(
          "respuesta_invalida",
          "la RPC no devolvió un arreglo de filas",
          { status },
        );
      }
      return filas.data;
    },
  };
}
