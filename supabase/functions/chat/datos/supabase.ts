// Cliente de Supabase que actúa como el usuario que llama (nunca con la service role).
// Lo comparten el verificador de permiso, la bitácora por RPC y el cliente de la RPC de consulta.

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
