// Comprueba que cada prompt.ts generado coincide con su prompt.md y que los prompts de
// sistema no contienen datos variables (fechas, trace_id) que romperían la caché.

import { assert, assertEquals } from "@std/assert";
import { AGENTES_CON_PROMPT, nombreConstante } from "./generar_prompts.ts";
import { PROMPT_COMUNICACION } from "./comunicacion/prompt.ts";
import { PROMPT_ORQUESTADOR } from "./orquestador/prompt.ts";
import { PROMPT_ANALISTA } from "./analista/prompt.ts";
import { PROMPT_COMUNICACION_SALIDA } from "./comunicacion-salida/prompt.ts";
import { PROMPT_DOMINIO_INVENTARIO } from "./dominio-inventario/prompt.ts";
import { PROMPT_DOMINIO_INGRESOS } from "./dominio-ingresos/prompt.ts";
import { PROMPT_DOMINIO_EVENTOS } from "./dominio-eventos/prompt.ts";

const PROMPTS: Record<string, string> = {
  PROMPT_COMUNICACION,
  PROMPT_ORQUESTADOR,
  PROMPT_ANALISTA,
  PROMPT_COMUNICACION_SALIDA,
  PROMPT_DOMINIO_INVENTARIO,
  PROMPT_DOMINIO_INGRESOS,
  PROMPT_DOMINIO_EVENTOS,
};

for (const agente of AGENTES_CON_PROMPT) {
  Deno.test(`prompts: ${agente}/prompt.ts está sincronizado con prompt.md`, async () => {
    const md = await Deno.readTextFile(new URL(`./${agente}/prompt.md`, import.meta.url));
    assertEquals(
      PROMPTS[nombreConstante(agente)],
      md,
      `regenera con: deno run --allow-read=agents --allow-write=agents agents/generar_prompts.ts`,
    );
  });

  Deno.test(`prompts: ${agente} no contiene fechas concretas ni identificadores`, () => {
    const texto = PROMPTS[nombreConstante(agente)];
    assert(texto.length > 200, "el prompt no puede estar vacío");
    assert(!/\b20\d\d-\d\d-\d\d\b/.test(texto), "sin fechas ISO en el prompt de sistema");
    assert(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-/i.test(texto), "sin UUID en el prompt");
  });
}
