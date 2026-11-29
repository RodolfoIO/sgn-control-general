// Interfaces de autenticación y permiso que usa el manejador HTTP (tarea F2-B2).
// Viven aparte de las implementaciones reales para que el manejador y sus pruebas
// no dependan de @supabase/supabase-js.

export interface UsuarioAutenticado {
  usuario_id: string;
  email: string | null;
}

/** Verifica un JWT de usuario. Devuelve `null` si el token no es válido o venció. */
export type VerificadorJwt = (token: string) => Promise<UsuarioAutenticado | null>;

/** Comprueba si el usuario tiene el permiso de página `asistente`. */
export type VerificadorPermiso = (jwt: string, usuario_id: string) => Promise<boolean>;
