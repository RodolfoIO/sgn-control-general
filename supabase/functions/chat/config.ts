// Modelos, esfuerzo y límites por agente (05-proveedor-openai.md#modelos-y-configuración).
// Un solo lugar; se puede sobrescribir por variable de entorno para experimentar.
// La función recibe un lector de entorno para que los nodos nunca lean Deno.env.

import type { Esfuerzo } from "./providers/types.ts";
import type { ConfigAgentes } from "./flujo/types.ts";

export type LectorEntorno = (clave: string) => string | undefined;

export const CONFIG_POR_DEFECTO: ConfigAgentes = {
  comunicacion: { modelo: "gpt-6-luna", esfuerzo: "none", maxTokensSalida: 1024 },
  // PROVISIONAL(F2-T1): igual a comunicación hasta medir si la salida necesita otro modelo.
  comunicacionSalida: { modelo: "gpt-6-luna", esfuerzo: "none", maxTokensSalida: 1024 },
  orquestador: { modelo: "gpt-6-luna", esfuerzo: "none", maxTokensSalida: 512 },
  dominio: { modelo: "gpt-6.1-sol", esfuerzo: "medium", maxTokensSalida: 2048 },
  analista: { modelo: "gpt-6.1-sol", esfuerzo: "low", maxTokensSalida: 1536 },
  limites: {
    maxPasos: 10,
    reintentosSalidaInvalida: 1,
    maxIntentosAnalista: 2,
    maxFilasAnalista: 200,
    limiteFilasSql: 500,
  },
};

const ESFUERZOS: readonly Esfuerzo[] = ["none", "low", "medium", "high"];

function esfuerzo(valor: string | undefined, porDefecto: Esfuerzo): Esfuerzo {
  return ESFUERZOS.includes(valor as Esfuerzo) ? valor as Esfuerzo : porDefecto;
}

export function cargarConfig(env: LectorEntorno): ConfigAgentes {
  const d = CONFIG_POR_DEFECTO;
  const agente = (
    clave: Exclude<keyof ConfigAgentes, "limites">,
    sufijo: string,
  ) => ({
    ...d[clave],
    modelo: env(`OPENAI_MODEL_${sufijo}`) || d[clave].modelo,
    esfuerzo: esfuerzo(env(`OPENAI_EFFORT_${sufijo}`), d[clave].esfuerzo),
  });
  return {
    comunicacion: agente("comunicacion", "COMUNICACION"),
    comunicacionSalida: agente("comunicacionSalida", "COMUNICACION_SALIDA"),
    orquestador: agente("orquestador", "ORQUESTADOR"),
    dominio: agente("dominio", "DOMINIO"),
    analista: agente("analista", "ANALISTA"),
    limites: { ...d.limites },
  };
}

export type NombreProveedor = "openai" | "fake";

/** `fake` por defecto: sin llave nunca se llama a OpenAI. */
export function nombreProveedor(env: LectorEntorno): NombreProveedor {
  return env("LLM_PROVIDER") === "openai" ? "openai" : "fake";
}
