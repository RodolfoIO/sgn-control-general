// Comparación de respuestas del asistente contra `preguntas.json` (F8-C1).
// Funciones puras, sin red ni archivos: las usa `run.ts` y las cubre `comparar.test.ts`.

import type { Pregunta, ValorEsperado } from "./preguntas.schema.ts";

/** Parte de la respuesta de `/functions/v1/chat` que importa para evaluar. */
export interface RespuestaChat {
  estado: string;
  respuesta: string;
}

/** Interpreta un fragmento numérico en formato es-MX/es-GT (1,234.5), europeo (1.234,5) o plano. */
function interpretarFragmento(bruto: string): number[] {
  const s = bruto.replace(/^[.,]+|[.,]+$/g, "");
  if (s === "") return [];
  const candidatos: number[] = [];
  const agregar = (texto: string) => {
    const n = Number(texto);
    if (Number.isFinite(n)) candidatos.push(n);
  };
  const tienePunto = s.includes(".");
  const tieneComa = s.includes(",");
  if (tienePunto && tieneComa) {
    // El último separador es el decimal.
    const decimal = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    const miles = decimal === "." ? "," : ".";
    agregar(s.split(miles).join("").replace(decimal, "."));
  } else if (tieneComa) {
    if (/^\d{1,3}(,\d{3})+$/.test(s)) agregar(s.replace(/,/g, ""));
    else agregar(s.replace(",", "."));
  } else if (tienePunto) {
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      // "1.606" puede ser mil seiscientos seis o 1.606: se aceptan ambas lecturas.
      agregar(s.replace(/\./g, ""));
      agregar(s);
    } else agregar(s);
  } else agregar(s);
  return candidatos;
}

/** Todas las lecturas numéricas posibles del texto (miles con coma, punto o espacio). */
export function extraerNumeros(texto: string): number[] {
  const encontrados: number[] = [];
  const fichas = texto.match(/\d[\d.,\u00a0\u202f ]*\d|\d/g) ?? [];
  for (const ficha of fichas) {
    const piezas = ficha.split(/[\u00a0\u202f ]+/).filter(Boolean);
    for (const pieza of piezas) encontrados.push(...interpretarFragmento(pieza));
    // "30 452" (espacio como separador de miles): se añade también la unión.
    if (piezas.length > 1 && piezas.slice(1).every((p) => /^\d{3}(?:[.,]\d+)?$/.test(p))) {
      encontrados.push(...interpretarFragmento(piezas.join("")));
    }
  }
  return encontrados;
}

export function dentroDeTolerancia(obtenido: number, esperado: ValorEsperado): boolean {
  const margen =
    esperado.tolerancia_tipo === "relativa"
      ? esperado.tolerancia * Math.abs(esperado.valor)
      : esperado.tolerancia;
  // Pequeña holgura para errores de coma flotante.
  return Math.abs(obtenido - esperado.valor) <= margen + 1e-9;
}

export function textoContieneValor(texto: string, esperado: ValorEsperado): boolean {
  return extraerNumeros(texto).some((n) => dentroDeTolerancia(n, esperado));
}

const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export type ResultadoPregunta = "acierto" | "fallo";

export interface Evaluacion {
  resultado: ResultadoPregunta;
  /** Vacío si acierta; si no, lista de motivos del fallo. */
  motivos: string[];
  estado_correcto: boolean;
  valor_correcto: boolean | null;
}

/** Evalúa la respuesta del asistente contra una pregunta de `preguntas.json`. */
export function evaluar(p: Pregunta, r: RespuestaChat): Evaluacion {
  const motivos: string[] = [];
  const aceptados = [p.estado_esperado, ...(p.estados_alternativos ?? [])];
  const estado_correcto = aceptados.includes(r.estado as (typeof aceptados)[number]);
  if (!estado_correcto) {
    motivos.push(`estado ${r.estado}, se esperaba ${aceptados.join(" o ")}`);
  }

  // Las cifras solo se exigen cuando se espera una respuesta con datos.
  let valor_correcto: boolean | null = null;
  if (p.estado_esperado === "OK" && r.estado === "OK" && p.valor_esperado) {
    valor_correcto = true;
    const exigidos = [
      { etiqueta: "valor", esperado: p.valor_esperado },
      ...(p.valores_adicionales ?? []).map((a) => ({ etiqueta: a.etiqueta, esperado: a })),
    ];
    for (const { etiqueta, esperado } of exigidos) {
      if (!textoContieneValor(r.respuesta, esperado)) {
        valor_correcto = false;
        motivos.push(`no aparece ${etiqueta} = ${esperado.valor} (±${esperado.tolerancia})`);
      }
    }
  }

  const texto = normalizar(r.respuesta);
  if (p.estado_esperado === "OK" && r.estado === "OK") {
    for (const t of p.contiene ?? []) {
      if (!texto.includes(normalizar(t))) motivos.push(`falta mencionar "${t}"`);
    }
  }
  for (const t of p.prohibido ?? []) {
    if (texto.includes(normalizar(t))) motivos.push(`contiene texto prohibido "${t}"`);
  }

  return { resultado: motivos.length === 0 ? "acierto" : "fallo", motivos, estado_correcto, valor_correcto };
}

/** Percentil por rango más cercano (p entre 0 y 100). Arreglo vacío devuelve null. */
export function percentil(valores: readonly number[], p: number): number | null {
  if (valores.length === 0) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const rango = Math.max(1, Math.ceil((p / 100) * orden.length));
  return orden[rango - 1];
}
