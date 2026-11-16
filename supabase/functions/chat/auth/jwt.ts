// Verificador real del JWT de usuario (tarea F2-B2).
//
// En la nube, con `verify_jwt = true`, el router de Supabase ya revisa la firma; en el
// compose local el router corre con `VERIFY_JWT=false`. En ambos casos la función vuelve
// a verificar el token con GoTrue (`auth.getUser`), que además detecta usuarios borrados
// o sesiones cerradas, y obtiene el id del usuario de forma confiable.

import type { SupabaseClient } from "@supabase/supabase-js";
import { crearClienteSupabase } from "../datos/supabase.ts";
import type { UsuarioAutenticado, VerificadorJwt } from "./types.ts";

export interface OpcionesVerificadorJwt {
  url: string;
  anonKey: string;
  fetch?: typeof fetch;
}

export function crearVerificadorJwt(opciones: OpcionesVerificadorJwt): VerificadorJwt {
  const cliente: SupabaseClient = crearClienteSupabase(opciones);
  return async (token: string): Promise<UsuarioAutenticado | null> => {
    const { data, error } = await cliente.auth.getUser(token);
    // GoTrue caído o inalcanzable no es "token inválido": se propaga y el manejador
    // responde 500 en lugar de un 401 engañoso.
    if (error && (error.name === "AuthRetryableFetchError" || (error.status ?? 0) >= 500)) {
      throw new Error(`no se pudo verificar el JWT con GoTrue (${error.status ?? "red"})`);
    }
    if (error || !data.user) return null;
    return { usuario_id: data.user.id, email: data.user.email ?? null };
  };
}
