// Modelos, esfuerzo y límites por agente (05-proveedor-openai.md#modelos-y-configuración).
// Un solo lugar; se puede sobrescribir por variable de entorno para experimentar.
// La función recibe un lector de entorno para que los nodos nunca lean Deno.env.

import type { Esfuerzo } from "./providers/types.ts";
import type { ConfigAgentes } from "./flujo/types.ts";

export type LectorEntorno = (clave: string) => string | undefined;

export const CONFIG_POR_DEFECTO: ConfigAgentes = {
  comunicacion: { modelo: "deepseek-flash", esfuerzo: "none", maxTokensSalida: 1024 },
  // PROVISIONAL(F2-T1): igual a comunicación hasta medir si la salida necesita otro modelo.
  comunicacionSalida: { modelo: "deepseek-flash", esfuerzo: "none", maxTokensSalida: 1024 },
  orquestador: { modelo: "deepseek-flash", esfuerzo: "none", maxTokensSalida: 512 },
  dominio: { modelo: "deepseek-flash", esfuerzo: "medium", maxTokensSalida: 2048 },
  analista: { modelo: "deepseek-flash", esfuerzo: "low", maxTokensSalida: 1536 },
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
  const modelosOpenAI: Record<Exclude<keyof ConfigAgentes, "limites">, string> = {
    comunicacion: "gpt-6-luna",
    comunicacionSalida: "gpt-6-luna",
    orquestador: "gpt-6-luna",
    dominio: "gpt-6.1-sol",
    analista: "gpt-6.1-sol",
  };
  const agente = (
    clave: Exclude<keyof ConfigAgentes, "limites">,
    sufijo: string,
  ) => ({
    ...d[clave],
    modelo: env(`LLM_MODEL_${sufijo}`) || env(`DEEPSEEK_MODEL_${sufijo}`) ||
      env(`OPENAI_MODEL_${sufijo}`) ||
      (env("LLM_PROVIDER") === "openai" ? modelosOpenAI[clave] : d[clave].modelo),
    esfuerzo: esfuerzo(
      env(`LLM_EFFORT_${sufijo}`) || env(`OPENAI_EFFORT_${sufijo}`),
      d[clave].esfuerzo,
    ),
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

export type NombreProveedor = "deepseek" | "openai" | "fake";

/** `fake` por defecto: sin llave nunca se llama a OpenAI. */
export function nombreProveedor(env: LectorEntorno): NombreProveedor {
  const proveedor = env("LLM_PROVIDER");
  return proveedor === "deepseek" || proveedor === "openai" ? proveedor : "fake";
}
