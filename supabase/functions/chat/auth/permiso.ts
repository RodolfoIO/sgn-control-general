// Verificador real del permiso de página `asistente` (tarea F2-B2).
//
// Cómo guarda SGN Control los permisos de página hoy (investigado en el repo):
// - `public.paginas(id, nombre)`: catálogo de páginas por nombre (p. ej. 'autorizaciones de eventos').
// - `autorizacion.acceso_paginas(pagina_id, rol_id, area_id, permiso_ver, permiso_editar,
//   permiso_eliminar)`: permiso por combinación rol + área.
// - `autorizacion.perfil(user_id, rol_id, area_id, ...)`: rol y área de cada usuario.
// - Vistas expuestas a `authenticated`: `public.vw_perfil` (user_id, rol, area, ...) y
//   `public.vw_acceso_paginas` (pagina, rol, area, permiso_ver, ...). El frontend las usa en
//   `src/api/auth/permissions.api.ts` y `src/hooks/usePermissions.ts`.
// - El rol `heroe` ve todo (`HERO_ROLE` en el frontend; `eventos_privado.tiene_permiso_pagina`
//   lo replica en SQL con `lower(btrim(rol)) = 'heroe'`).
//
// Esta función replica esa regla con el cliente del usuario (su JWT), sin service role:
//   1. `vw_perfil` → rol y área del usuario.
//   2. rol `heroe` → permitido.
//   3. `vw_acceso_paginas` con pagina = 'asistente', mismo rol y área, `permiso_ver = true`.
//
// PROVISIONAL(F2-A2): la página `asistente` todavía no existe en `public.paginas`. Mientras
// tanto el modo por defecto es `permitir_autenticados` (cualquier usuario con JWT válido
// pasa). Cuando F2-A2 se fusione, cambiar el valor por defecto a `estricto` (o fijar
// `ASISTENTE_PERMISO_MODO=estricto` en el entorno). Si Rodolfo publica una función SQL
// (p. ej. `public.tiene_permiso_pagina('asistente','ver')`), conviene llamarla en lugar de
// estas dos consultas.

import { crearClienteSupabase } from "../datos/supabase.ts";
import type { VerificadorPermiso } from "./types.ts";

export const PAGINA_ASISTENTE = "asistente";
export const ROL_HEROE = "heroe";

export type ModoPermiso = "estricto" | "permitir_autenticados";

/** PROVISIONAL(F2-A2): pasa a `estricto` cuando exista el permiso en la base. */
export const MODO_PERMISO_POR_DEFECTO: ModoPermiso = "permitir_autenticados";

export function modoPermiso(valor: string | undefined): ModoPermiso {
  if (valor === "estricto" || valor === "permitir_autenticados") return valor;
  return MODO_PERMISO_POR_DEFECTO;
}

export interface OpcionesVerificadorPermiso {
  url: string;
  anonKey: string;
  modo: ModoPermiso;
  fetch?: typeof fetch;
}

export function crearVerificadorPermiso(opciones: OpcionesVerificadorPermiso): VerificadorPermiso {
  return async (jwt: string, usuario_id: string): Promise<boolean> => {
    if (opciones.modo === "permitir_autenticados") return true;

    const cliente = crearClienteSupabase({ ...opciones, jwt });
    const perfil = await cliente
      .from("vw_perfil")
      .select("rol, area")
      .eq("user_id", usuario_id)
      .limit(1)
      .maybeSingle();
    // Un error de la base no es "sin permiso": se propaga (500) en lugar de un 403 engañoso.
    if (perfil.error) throw new Error(`no se pudo leer el perfil: ${perfil.error.message}`);
    if (!perfil.data) return false;

    const rol = String(perfil.data.rol ?? "").trim().toLowerCase();
    if (rol === ROL_HEROE) return true;
    if (perfil.data.area === null || perfil.data.area === undefined) return false;

    const acceso = await cliente
      .from("vw_acceso_paginas")
      .select("permiso_ver")
      .eq("pagina", PAGINA_ASISTENTE)
      .eq("rol", perfil.data.rol)
      .eq("area", perfil.data.area)
      .eq("permiso_ver", true)
      .limit(1);
    if (acceso.error) throw new Error(`no se pudo leer el permiso: ${acceso.error.message}`);
    return (acceso.data?.length ?? 0) > 0;
  };
}
