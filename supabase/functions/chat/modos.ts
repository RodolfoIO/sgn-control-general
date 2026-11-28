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
 * según el correo del usuario (datos/cliente.fake.ts). Por defecto `rpc` (D-025): `fake` solo
 * con el valor explícito `CONSULTA_MODO=fake`, para que producción sin la variable nunca
 * responda con fixtures.
 */
export type ModoConsulta = "rpc" | "fake";

export function modoConsulta(env: LectorEntorno): ModoConsulta {
  return env("CONSULTA_MODO") === "fake" ? "fake" : "rpc";
}

/** Avisos de arranque cuando se usan dobles de prueba (no deben llegar a producción). */
export function avisosModosFake(env: LectorEntorno): string[] {
  const avisos: string[] = [];
  if (env("LLM_PROVIDER") === "fake") avisos.push("LLM_PROVIDER=fake: respuestas simuladas");
  if (modoConsulta(env) === "fake") avisos.push("CONSULTA_MODO=fake: consultas con fixtures");
  return avisos;
}
