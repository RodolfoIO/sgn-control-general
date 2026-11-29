// Genera `agents/<agente>/prompt.ts` a partir de `agents/<agente>/prompt.md`.
//
// Por qué no `import prompt from "./prompt.md" with { type: "text" }`: funciona en Deno 2.9
// (deno check y deno test), pero el Edge Runtime del compose (supabase/edge-runtime v1.77.4)
// y el de Supabase en la nube no garantizan las importaciones de texto, y leer el archivo con
// Deno.readTextFile en tiempo de ejecución obligaría a empaquetarlo como archivo estático y
// haría el nodo dependiente del sistema de archivos. Exportar el texto como string TS funciona
// en cualquier runtime. `prompt.md` sigue siendo la fuente que se edita y se revisa;
// `prompts_test.ts` falla si alguien edita el .md y olvida regenerar.
//
// Uso (desde supabase/functions/chat):
//   deno run --allow-read=agents --allow-write=agents agents/generar_prompts.ts

export const AGENTES_CON_PROMPT = [
  "comunicacion",
  "orquestador",
  "analista",
  "comunicacion-salida",
  // Agentes de dominio: cada uno aporta solo su prompt (plantilla en agents/comun/agente-dominio.ts).
  "dominio-inventario",
  "dominio-ingresos",
  "dominio-eventos",
] as const;
export type AgenteConPrompt = typeof AGENTES_CON_PROMPT[number];

/** `comunicacion-salida` → `PROMPT_COMUNICACION_SALIDA`. */
export function nombreConstante(agente: AgenteConPrompt): string {
  return `PROMPT_${agente.toUpperCase().replace(/-/g, "_")}`;
}

/** Escapa un texto para meterlo en una plantilla literal de JS sin alterar su contenido. */
export function escaparPlantilla(texto: string): string {
  return texto.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
}

/** Contenido completo del archivo `prompt.ts` para el texto de `prompt.md`. */
export function contenidoPromptTs(agente: AgenteConPrompt, markdown: string): string {
  return [
    `// GENERADO por agents/generar_prompts.ts desde agents/${agente}/prompt.md. NO EDITAR A MANO:`,
    "// edita el .md y vuelve a generar. prompts_test.ts comprueba que estén sincronizados.",
    "",
    `export const ${nombreConstante(agente)} = \`${escaparPlantilla(markdown)}\`;`,
    "",
  ].join("\n");
}

if (import.meta.main) {
  const base = new URL(".", import.meta.url);
  for (const agente of AGENTES_CON_PROMPT) {
    const md = await Deno.readTextFile(new URL(`${agente}/prompt.md`, base));
    await Deno.writeTextFile(new URL(`${agente}/prompt.ts`, base), contenidoPromptTs(agente, md));
    console.log(`agents/${agente}/prompt.ts regenerado`);
  }
}
