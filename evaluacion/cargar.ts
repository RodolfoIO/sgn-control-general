// Utilidades de archivo compartidas por `run.ts`, `validar.ts` y `verificar-esperadas.ts`.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { archivoPreguntasSchema, verificarDistribucion } from "./preguntas.schema.ts";
import type { Pregunta } from "./preguntas.schema.ts";

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const RUTA_PREGUNTAS = join(RAIZ, "evaluacion", "preguntas.json");

/** Lee un archivo `CLAVE=valor` (como `docker/local.env`); ignora comentarios. */
export function leerEnvArchivo(ruta: string): Record<string, string> {
  if (!existsSync(ruta)) return {};
  const env: Record<string, string> = {};
  for (const linea of readFileSync(ruta, "utf8").split("\n")) {
    if (linea.trim().startsWith("#")) continue;
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

/** Carga `preguntas.json`; lanza con el detalle si no cumple el esquema o la distribución de F1-C4. */
export function cargarPreguntas(ruta: string = RUTA_PREGUNTAS): { preguntas: Pregunta[]; semilla: number } {
  const crudo = JSON.parse(readFileSync(ruta, "utf8")) as unknown;
  const analizado = archivoPreguntasSchema.safeParse(crudo);
  if (!analizado.success) {
    const detalle = analizado.error.issues
      .map((i) => `  - ${i.path.join(".") || "(raíz)"}: ${i.message}`)
      .join("\n");
    throw new Error(`preguntas.json no cumple el esquema:\n${detalle}`);
  }
  const problemas = verificarDistribucion(analizado.data.preguntas);
  if (problemas.length > 0) throw new Error(`Distribución insuficiente:\n  - ${problemas.join("\n  - ")}`);
  return { preguntas: analizado.data.preguntas, semilla: analizado.data.semilla_seed };
}
