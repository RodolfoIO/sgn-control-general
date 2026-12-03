// Valida `evaluacion/preguntas.json` contra el esquema y la distribución de F1-C4 / F6-C1.
//
//   node evaluacion/validar.ts [ruta]      (o: npx tsx evaluacion/validar.ts)
//
// Termina con código 1 si algo falla. No necesita Vitest ni un servidor.

import { resolve } from "node:path";
import { cargarPreguntas, RUTA_PREGUNTAS } from "./cargar.ts";
import { contarPreguntas } from "./preguntas.schema.ts";

try {
  const ruta = process.argv[2] ? resolve(process.argv[2]) : RUTA_PREGUNTAS;
  const { preguntas, semilla } = cargarPreguntas(ruta);
  console.log(`OK: ${preguntas.length} preguntas válidas (semilla del seed ${semilla}).`);
  for (const [clave, n] of Object.entries(contarPreguntas(preguntas))) {
    console.log(`  ${clave.padEnd(22)} ${n}`);
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
