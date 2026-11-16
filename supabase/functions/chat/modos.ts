// Modos de cableado que index.ts lee del entorno (tarea F5-B4). Funciones puras para probarlas
// sin Deno.env. Cualquier valor desconocido cae en el modo por defecto.

import type { LectorEntorno } from "./config.ts";

/** `completo` = grafo real (F5-B4); `eco` = agente de eco de la Fase 2 (H1). */
export type ModoGrafo = "completo" | "eco";

export function modoGrafo(env: LectorEntorno): ModoGrafo {
  return env("ASISTENTE_GRAFO") === "eco" ? "eco" : "completo";
}

/**
 * `rpc` = `public.agentes_ejecutar_consulta` con el JWT del usuario; `fake` = fixtures del seed
 * según el correo del usuario (datos/cliente.fake.ts).
 * PROVISIONAL(F4-A3): `fake` por defecto mientras no exista la RPC de consulta; al entregarse,
 * el valor por defecto pasa a `rpc`.
 */
export type ModoConsulta = "rpc" | "fake";

export function modoConsulta(env: LectorEntorno): ModoConsulta {
  return env("CONSULTA_MODO") === "rpc" ? "rpc" : "fake";
}
