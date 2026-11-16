// Cliente de Supabase. Con `anonKey` + `jwt` actúa como el usuario que llama (permiso y consulta).
// La única excepción es la bitácora por RPC, que index.ts crea con la llave de servicio.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface OpcionesClienteSupabase {
  url: string;
  anonKey: string;
  /** JWT del usuario. Sin él, el cliente solo lleva la anon key (p. ej. para auth.getUser). */
  jwt?: string;
  /** `fetch` inyectable para pruebas sin red. */
  fetch?: typeof fetch;
}

export function crearClienteSupabase(opciones: OpcionesClienteSupabase): SupabaseClient {
  const headers: Record<string, string> = {};
  if (opciones.jwt) headers.Authorization = `Bearer ${opciones.jwt}`;
  return createClient(opciones.url, opciones.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers, ...(opciones.fetch ? { fetch: opciones.fetch } : {}) },
  });
}
