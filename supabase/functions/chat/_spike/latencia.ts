// Spike F2-B1: latencia de OpenAI (5 llamadas seguidas y 3 en paralelo con Promise.all).
//
// PENDIENTE (requiere llave de Rodolfo, F1-T2). NO se ha ejecutado.
// Uso, solo con autorización de quien pone la llave y desde supabase/functions/chat/:
//   OPENAI_API_KEY=... deno run --allow-env=OPENAI_API_KEY,OPENAI_MODEL_SPIKE \
//     --allow-net=api.openai.com _spike/latencia.ts
// Nunca lo ejecutes en CI ni lo conviertas en prueba: las pruebas usan LLM_PROVIDER=fake.
// Costo aproximado: 8 llamadas cortas (unos cientos de tokens cada una).
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

const llave = Deno.env.get("OPENAI_API_KEY");
if (!llave) {
  console.error("Falta OPENAI_API_KEY. Este script no se ejecuta sin llave (F1-T2).");
  Deno.exit(1);
}

// PROVISIONAL(F1-T2): modelo por defecto tomado de config.ts (agente de comunicación).
const modelo = Deno.env.get("OPENAI_MODEL_SPIKE") ?? "gpt-6-luna";
const cliente = new OpenAI({ apiKey: llave, timeout: 30_000, maxRetries: 0 });
const Sobre = z.object({
  estado: z.enum(["OK", "FALTA_INFO", "SIN_DATOS", "ESCALAR"]),
  resumen: z.string(),
});

async function llamada(i: number): Promise<number> {
  const t0 = performance.now();
  const r = await cliente.responses.parse({
    model: modelo,
    input: `Responde con estado OK y un resumen de 5 palabras sobre el número ${i}.`,
    text: { format: zodTextFormat(Sobre, "sobre") },
    max_output_tokens: 200,
    store: false,
  });
  const ms = performance.now() - t0;
  console.log(
    `#${i}: ${ms.toFixed(0)} ms, entrada=${r.usage?.input_tokens} salida=${r.usage?.output_tokens}`,
  );
  return ms;
}

const resumen = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  return `min=${o[0].toFixed(0)} mediana=${o[Math.floor(o.length / 2)].toFixed(0)} max=${
    o[o.length - 1].toFixed(0)
  } ms`;
};

console.log(`Modelo: ${modelo}`);
console.log("— 5 llamadas seguidas —");
const seguidas: number[] = [];
for (let i = 1; i <= 5; i++) seguidas.push(await llamada(i));
console.log(`Seguidas: ${resumen(seguidas)}, total=${seguidas.reduce((a, b) => a + b, 0)} ms`);

console.log("— 3 llamadas en paralelo —");
const t0 = performance.now();
const paralelas = await Promise.all([6, 7, 8].map(llamada));
console.log(`Paralelas: ${resumen(paralelas)}, pared=${(performance.now() - t0).toFixed(0)} ms`);
