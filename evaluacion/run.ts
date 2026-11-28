// Evaluación del asistente contra el compose local (tarea F8-C1).
//
//   npm run eval -- --config fake
//   npm run eval -- --config openai-inicial --repeticiones 3
//
// Requiere Node >= 22.18 (ejecuta TypeScript quitando los tipos); con versiones anteriores:
// `npx tsx evaluacion/run.ts --config fake`. Para cada pregunta de `preguntas.json` inicia
// sesión con el usuario indicado en GoTrue local, llama a `/functions/v1/chat`, compara
// estado y cifras (ver `comparar.ts`), mide el tiempo y guarda
// `evaluacion/resultados/<fecha>-<config>.json`.
//
// No llama a OpenAI: solo habla con el compose. Con qué proveedor responde `/chat` lo decide
// `LLM_PROVIDER` en el compose (`fake` por defecto); `--config` solo etiqueta la corrida.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { cargarPreguntas, leerEnvArchivo, RAIZ, RUTA_PREGUNTAS } from "./cargar.ts";
import { evaluar, percentil } from "./comparar.ts";
import type { Evaluacion } from "./comparar.ts";
import { contarPreguntas } from "./preguntas.schema.ts";
import type { Pregunta } from "./preguntas.schema.ts";

const AYUDA = `Uso: npm run eval -- [opciones]

  --config <nombre>      Etiqueta de la corrida (default: fake). Va en el nombre del archivo.
  --url <url>            Gateway del compose (default: http://localhost:8000).
  --preguntas <ruta>     Archivo de preguntas (default: evaluacion/preguntas.json).
  --ids <ID,ID>          Solo esas preguntas.
  --categorias <c,c>     Solo esas categorías (dominio, entre_dominios, sin_respuesta, ...).
  --repeticiones <n>     Repite cada pregunta n veces (default: 1).
  --timeout <ms>         Límite por pregunta (default: 60000).
  --salida <carpeta>     Carpeta de resultados (default: evaluacion/resultados).
  --umbral <0-1>         Termina con código 1 si la tasa de aciertos queda por debajo.
  --password <clave>     Contraseña de los usuarios de prueba (default: SGN_EVAL_PASSWORD o sgn-local-123).
  --validar              Solo valida preguntas.json y termina.
  --ayuda                Muestra esta ayuda.

Llave anon: variable SUPABASE_ANON_KEY o la de docker/local.env.`;

// --------------------------------------------------------------------------- utilidades

const redondear = (n: number | null, dec = 0) =>
  n === null ? null : Math.round(n * 10 ** dec) / 10 ** dec;

async function pedirJson(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<{ status: number; cuerpo: unknown }> {
  const respuesta = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const texto = await respuesta.text();
  let cuerpo: unknown = texto;
  try {
    cuerpo = JSON.parse(texto);
  } catch {
    // Se deja el texto crudo para el mensaje de error.
  }
  return { status: respuesta.status, cuerpo };
}

// ----------------------------------------------------------------------------- sesión

class Sesiones {
  private tokens = new Map<string, string>();
  private url: string;
  private anonKey: string;
  private password: string;
  private timeoutMs: number;

  // Sin propiedades de parámetro: Node solo quita tipos y no las admite.
  constructor(url: string, anonKey: string, password: string, timeoutMs: number) {
    this.url = url;
    this.anonKey = anonKey;
    this.password = password;
    this.timeoutMs = timeoutMs;
  }

  async token(email: string): Promise<string> {
    const guardado = this.tokens.get(email);
    if (guardado) return guardado;
    const { status, cuerpo } = await pedirJson(
      `${this.url}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: this.anonKey },
        body: JSON.stringify({ email, password: this.password }),
      },
      this.timeoutMs,
    );
    const token = (cuerpo as { access_token?: unknown } | null)?.access_token;
    if (status !== 200 || typeof token !== "string") {
      throw new Error(`No se pudo iniciar sesión como ${email} (HTTP ${status}): ${JSON.stringify(cuerpo)}`);
    }
    this.tokens.set(email, token);
    return token;
  }
}

// ----------------------------------------------------------------------------- corrida

interface ResultadoCorrida {
  id: string;
  categoria: Pregunta["categoria"];
  usuario: string;
  repeticion: number;
  estado_esperado: string;
  estados_alternativos: string[];
  estado_obtenido: string;
  resultado: Evaluacion["resultado"];
  motivos: string[];
  tiempo_ms: number;
  duracion_servidor_ms: number | null;
  trace_id: string;
  http_status: number | null;
  error: string | null;
  respuesta: string;
  consultas: unknown;
}

async function ejecutarPregunta(
  p: Pregunta,
  repeticion: number,
  sesiones: Sesiones,
  url: string,
  anonKey: string,
  timeoutMs: number,
): Promise<ResultadoCorrida> {
  const trace_id = crypto.randomUUID();
  const base = {
    id: p.id,
    categoria: p.categoria,
    usuario: p.usuario,
    repeticion,
    estado_esperado: p.estado_esperado,
    estados_alternativos: p.estados_alternativos ?? [],
    trace_id,
  };
  const inicio = performance.now();
  try {
    const token = await sesiones.token(p.usuario);
    const { status, cuerpo } = await pedirJson(
      `${url}/functions/v1/chat`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ trace_id, pregunta: p.pregunta, historial: [] }),
      },
      timeoutMs,
    );
    const tiempo_ms = Math.round(performance.now() - inicio);
    const c = cuerpo as Record<string, unknown> | null;
    if (status !== 200 || typeof c?.estado !== "string") {
      return {
        ...base,
        estado_obtenido: "ERROR_HTTP",
        resultado: "fallo",
        motivos: [`HTTP ${status}: ${JSON.stringify(cuerpo).slice(0, 300)}`],
        tiempo_ms,
        duracion_servidor_ms: null,
        http_status: status,
        error: `HTTP ${status}`,
        respuesta: "",
        consultas: [],
      };
    }
    const respuesta = typeof c.respuesta === "string" ? c.respuesta : "";
    const ev = evaluar(p, { estado: c.estado, respuesta });
    return {
      ...base,
      estado_obtenido: c.estado,
      resultado: ev.resultado,
      motivos: ev.motivos,
      tiempo_ms,
      duracion_servidor_ms: typeof c.duracion_ms === "number" ? c.duracion_ms : null,
      http_status: status,
      error: null,
      respuesta,
      consultas: c.consultas ?? [],
    };
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : String(e);
    return {
      ...base,
      estado_obtenido: "ERROR_RED",
      resultado: "fallo",
      motivos: [mensaje],
      tiempo_ms: Math.round(performance.now() - inicio),
      duracion_servidor_ms: null,
      http_status: null,
      error: mensaje,
      respuesta: "",
      consultas: [],
    };
  }
}

// ----------------------------------------------------------------------------- resumen

interface Tasa {
  aciertos: number;
  total: number;
  tasa: number | null;
}

function tasa(resultados: readonly ResultadoCorrida[]): Tasa {
  const aciertos = resultados.filter((r) => r.resultado === "acierto").length;
  return { aciertos, total: resultados.length, tasa: resultados.length ? aciertos / resultados.length : null };
}

function resumir(resultados: readonly ResultadoCorrida[]) {
  const porCategoria: Record<string, Tasa> = {};
  for (const c of new Set(resultados.map((r) => r.categoria))) {
    porCategoria[c] = tasa(resultados.filter((r) => r.categoria === c));
  }
  const tiempos = resultados.map((r) => r.tiempo_ms);
  return {
    total: tasa(resultados),
    con_datos_ok: tasa(resultados.filter((r) => r.estado_esperado === "OK")),
    // Rechazos: preguntas que deben terminar en FUERA_DE_ALCANCE (o su alternativa ESCALAR).
    rechazos_correctos: tasa(resultados.filter((r) => r.estado_esperado === "FUERA_DE_ALCANCE")),
    sin_datos_correctos: tasa(resultados.filter((r) => r.estado_esperado === "SIN_DATOS")),
    falta_info_correctos: tasa(resultados.filter((r) => r.estado_esperado === "FALTA_INFO")),
    por_categoria: porCategoria,
    errores_http_o_red: resultados.filter((r) => r.http_status !== 200).length,
    tiempo_ms: {
      p50: redondear(percentil(tiempos, 50)),
      p95: redondear(percentil(tiempos, 95)),
      max: tiempos.length ? Math.max(...tiempos) : null,
      media: tiempos.length ? redondear(tiempos.reduce((a, b) => a + b, 0) / tiempos.length) : null,
    },
  };
}

const pct = (t: Tasa) => (t.tasa === null ? "n/a" : `${t.aciertos}/${t.total} (${(t.tasa * 100).toFixed(1)} %)`);

function imprimirResumen(
  config: string,
  resultados: readonly ResultadoCorrida[],
  resumen: ReturnType<typeof resumir>,
) {
  const out = console.log;
  out(`\nResumen de la corrida "${config}"`);
  out("-".repeat(52));
  out(`Aciertos totales        ${pct(resumen.total)}`);
  out(`  con cifras (OK)       ${pct(resumen.con_datos_ok)}`);
  out(`Rechazos correctos      ${pct(resumen.rechazos_correctos)}`);
  out(`SIN_DATOS correctos     ${pct(resumen.sin_datos_correctos)}`);
  out(`FALTA_INFO correctos    ${pct(resumen.falta_info_correctos)}`);
  out(`Errores HTTP/red        ${resumen.errores_http_o_red}`);
  out(`Tiempo p50 / p95 / max  ${resumen.tiempo_ms.p50} / ${resumen.tiempo_ms.p95} / ${resumen.tiempo_ms.max} ms`);
  out("Por categoría:");
  for (const [c, t] of Object.entries(resumen.por_categoria)) out(`  ${c.padEnd(18)} ${pct(t)}`);
  const fallos = resultados.filter((r) => r.resultado === "fallo");
  if (fallos.length > 0) {
    out(`\nFallos (${fallos.length}):`);
    for (const f of fallos) out(`  ${f.id}${f.repeticion > 1 ? ` #${f.repeticion}` : ""} [${f.estado_obtenido}] ${f.motivos.join("; ")}`);
  }
}

function rutaLibre(carpeta: string, fecha: string, config: string): string {
  const seguro = config.replace(/[^A-Za-z0-9._-]/g, "_");
  let ruta = join(carpeta, `${fecha}-${seguro}.json`);
  for (let n = 2; existsSync(ruta); n++) ruta = join(carpeta, `${fecha}-${seguro}-${n}.json`);
  return ruta;
}

// -------------------------------------------------------------------------------- main

async function main(): Promise<number> {
  const { values: a } = parseArgs({
    options: {
      config: { type: "string", default: "fake" },
      url: { type: "string", default: "http://localhost:8000" },
      preguntas: { type: "string", default: RUTA_PREGUNTAS },
      ids: { type: "string" },
      categorias: { type: "string" },
      repeticiones: { type: "string", default: "1" },
      timeout: { type: "string", default: "60000" },
      salida: { type: "string", default: join(RAIZ, "evaluacion", "resultados") },
      umbral: { type: "string" },
      password: { type: "string" },
      validar: { type: "boolean", default: false },
      ayuda: { type: "boolean", default: false },
    },
  });
  if (a.ayuda) {
    console.log(AYUDA);
    return 0;
  }

  // Se valida siempre antes de hablar con el compose.
  const { preguntas: todas, semilla } = cargarPreguntas(resolve(a.preguntas));
  console.log(`preguntas.json válido: ${todas.length} preguntas (semilla del seed ${semilla}).`);
  console.log(`Distribución: ${JSON.stringify(contarPreguntas(todas))}`);
  if (a.validar) return 0;

  const ids = a.ids?.split(",").map((s) => s.trim());
  const categorias = a.categorias?.split(",").map((s) => s.trim());
  const preguntas = todas.filter(
    (p) => (!ids || ids.includes(p.id)) && (!categorias || categorias.includes(p.categoria)),
  );
  if (preguntas.length === 0) throw new Error("Ningún caso coincide con --ids/--categorias.");

  const repeticiones = Number(a.repeticiones);
  const timeoutMs = Number(a.timeout);
  if (!Number.isInteger(repeticiones) || repeticiones < 1) throw new Error("--repeticiones debe ser un entero >= 1");
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error("--timeout debe ser un número positivo");

  const envLocal = leerEnvArchivo(join(RAIZ, "docker", "local.env"));
  const anonKey = process.env.SUPABASE_ANON_KEY ?? envLocal.SUPABASE_ANON_KEY;
  if (!anonKey) throw new Error("Falta SUPABASE_ANON_KEY (variable de entorno o docker/local.env).");
  const password = a.password ?? process.env.SGN_EVAL_PASSWORD ?? "sgn-local-123";
  const url = a.url.replace(/\/+$/, "");

  const sesiones = new Sesiones(url, anonKey, password, timeoutMs);
  const resultados: ResultadoCorrida[] = [];
  const inicioCorrida = new Date();
  console.log(`Corrida "${a.config}": ${preguntas.length} preguntas x ${repeticiones} contra ${url}`);

  for (let rep = 1; rep <= repeticiones; rep++) {
    for (const p of preguntas) {
      const r = await ejecutarPregunta(p, rep, sesiones, url, anonKey, timeoutMs);
      resultados.push(r);
      const marca = r.resultado === "acierto" ? "OK   " : "FALLO";
      console.log(`${marca} ${p.id.padEnd(8)} ${String(r.tiempo_ms).padStart(6)} ms  ${r.estado_obtenido}`);
    }
  }

  const resumen = resumir(resultados);
  imprimirResumen(a.config, resultados, resumen);

  mkdirSync(a.salida, { recursive: true });
  const fecha = inicioCorrida.toISOString().slice(0, 10);
  const ruta = rutaLibre(a.salida, fecha, a.config);
  writeFileSync(
    ruta,
    JSON.stringify(
      {
        meta: {
          config: a.config,
          inicio: inicioCorrida.toISOString(),
          fin: new Date().toISOString(),
          url,
          repeticiones,
          semilla_seed: semilla,
          preguntas_ejecutadas: preguntas.length,
          node: process.version,
          nota: "El proveedor lo fija LLM_PROVIDER en el compose; --config solo etiqueta la corrida.",
        },
        resumen,
        resultados,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`\nResultados guardados en ${ruta}`);

  if (a.umbral !== undefined) {
    const umbral = Number(a.umbral);
    if ((resumen.total.tasa ?? 0) < umbral) {
      console.error(`Tasa de aciertos por debajo del umbral ${umbral}.`);
      return 1;
    }
  }
  return 0;
}

main().then(
  (codigo) => {
    process.exitCode = codigo;
  },
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 2;
  },
);
