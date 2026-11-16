// Dobles de autenticación y permiso para pruebas (sin red).

import type { UsuarioAutenticado, VerificadorJwt, VerificadorPermiso } from "./types.ts";

/** JWT falso: acepta solo los tokens del mapa. */
export function crearVerificadorJwtFake(
  tokens: Record<string, UsuarioAutenticado>,
): VerificadorJwt {
  return (token) => Promise.resolve(tokens[token] ?? null);
}

export interface PermisoFake {
  verificar: VerificadorPermiso;
  /** Consultas recibidas, para comprobar que se pasó el JWT del usuario. */
  readonly consultas: { jwt: string; usuario_id: string }[];
}

/** Permiso falso: concede el permiso a los usuarios de la lista. */
export function crearVerificadorPermisoFake(usuariosConPermiso: Iterable<string>): PermisoFake {
  const permitidos = new Set(usuariosConPermiso);
  const consultas: { jwt: string; usuario_id: string }[] = [];
  return {
    consultas,
    verificar(jwt, usuario_id) {
      consultas.push({ jwt, usuario_id });
      return Promise.resolve(permitidos.has(usuario_id));
    },
  };
}
