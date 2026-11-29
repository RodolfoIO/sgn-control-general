// Enmascarado de datos sensibles antes de guardar `entrada` y `salida` en la bitácora
// (04-gobernanza-y-seguridad.md#bitácora-de-ejecución).
//
// Reglas, en este orden (los tokens primero porque contienen dígitos y puntos):
//   1. Tokens JWT (`eyJ...`) y llaves tipo `sk-...`      → [TOKEN]
//   2. Correos electrónicos                              → [CORREO]
//   3. DPI guatemalteco: 13 dígitos (4-5-4, con o sin espacios/guiones) → [DPI]
//   4. Teléfonos de Guatemala: 8 dígitos que empiezan en 2-7, opcionalmente con
//      +502 y separados en 4-4                           → [TELEFONO]
//
// Límite conocido: un número de 8 dígitos que empiece en 2-7 (p. ej. una fecha
// 20261027 sin separadores) también se enmascara. En la bitácora preferimos un falso
// positivo a filtrar un teléfono.

import type { RegistroEjecucion } from "../contract.ts";
import type { Registrador } from "../flujo/types.ts";

const REGLAS: readonly [RegExp, string][] = [
  [/\beyJ[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+){0,2}/g, "[TOKEN]"],
  [/\bsk-[A-Za-z0-9_-]{8,}/g, "[TOKEN]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, "[CORREO]"],
  [/(?<!\d)\d{4}[\s-]?\d{5}[\s-]?\d{4}(?!\d)/g, "[DPI]"],
  [/(?<![\d+])(?:\+?502[\s-]?)?[2-7]\d{3}[\s-]?\d{4}(?!\d)/g, "[TELEFONO]"],
];

export function enmascarar(texto: string): string;
export function enmascarar(texto: string | null): string | null;
export function enmascarar(texto: string | null): string | null {
  if (texto === null) return null;
  return REGLAS.reduce((acc, [patron, reemplazo]) => acc.replace(patron, reemplazo), texto);
}

/** Enmascara todas las cadenas (valores y llaves) de un valor JSON arbitrario, sin mutarlo. */
export function enmascararJson(valor: unknown): unknown {
  if (typeof valor === "string") return enmascarar(valor);
  if (Array.isArray(valor)) return valor.map(enmascararJson);
  if (valor !== null && typeof valor === "object") {
    return Object.fromEntries(
      Object.entries(valor).map(([k, v]) => [enmascarar(k), enmascararJson(v)]),
    );
  }
  return valor;
}

/** Devuelve una copia de la fila con `entrada`, `salida`, `error` y `herramientas` (SQL) enmascarados. */
export function enmascararFila(fila: RegistroEjecucion): RegistroEjecucion {
  return {
    ...fila,
    entrada: enmascarar(fila.entrada),
    salida: enmascarar(fila.salida),
    error: enmascarar(fila.error),
    herramientas: enmascararJson(fila.herramientas),
  };
}

/**
 * Envoltorio que garantiza el enmascarado antes de persistir, sea cual sea el registrador
 * de abajo (memoria, consola, RPC o uno futuro). El manejador HTTP lo aplica SIEMPRE al
 * contexto de cada petición, así que ni los nodos ni el ejecutor tienen que acordarse.
 * Enmascarar es idempotente (`[CORREO]` no vuelve a coincidir con ninguna regla), por lo
 * que no importa que el registrador de abajo también enmascare.
 */
export function conEnmascarado(registrador: Registrador): Registrador {
  return { registrar: (fila) => registrador.registrar(enmascararFila(fila)) };
}
