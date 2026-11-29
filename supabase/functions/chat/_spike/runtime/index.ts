// Spike F2-B1: función mínima para comprobar que las dependencias cargan dentro de
// supabase/edge-runtime:v1.77.4 (Deno 2.1.4). NO llama a OpenAI ni a la base.
// Uso: ver docs/agentes/spike-deno.md (se copia a una carpeta temporal de funciones).
import { z } from "npm:zod@4.6.7";
import OpenAI from "npm:openai@7.45.1";
import { zodTextFormat } from "npm:openai@7.45.1/helpers/zod";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { loadModule, parseSync } from "npm:libpg-query@18.1.5-lowmem-32.0";

Deno.serve(async () => {
  const resultado: Record<string, unknown> = { deno: Deno.version.deno };
  const t0 = performance.now();

  // 1) zodTextFormat con un esquema parecido al sobre del contrato (sin llamar a la API).
  const Sobre = z.object({
    estado: z.enum(["OK", "FALTA_INFO", "SIN_DATOS", "ESCALAR"]),
    resumen: z.string(),
    faltantes: z.array(z.string()),
  });
  const formato = zodTextFormat(Sobre, "sobre");
  resultado.zodTextFormat = { tipo: formato.type, nombre: formato.name, strict: formato.strict };

  // 2) Cliente OpenAI construido con llave ficticia (no se usa).
  const cliente = new OpenAI({ apiKey: "sk-ficticia-no-se-usa" });
  resultado.openai = typeof cliente.responses.parse === "function";

  // 3) supabase-js.
  const sb = createClient("http://gateway:8000", "anon-ficticia");
  resultado.supabase = typeof sb.rpc === "function";

  // 4) Parser SQL (WASM).
  const tp = performance.now();
  await loadModule();
  const ast = parseSync("with t as (select 1) select * from t; delete from x");
  resultado.libpgQuery = {
    sentencias: ast.stmts?.length,
    cargaMs: Math.round(performance.now() - tp),
  };

  resultado.totalMs = Math.round(performance.now() - t0);
  resultado.memoria = Deno.memoryUsage();
  return Response.json(resultado);
});
