// Esquema de `evaluacion/preguntas.json` (tarea F1-C3, contrato compartido).
//
// Lo usan `validar.ts`, `verificar-esperadas.ts` y `run.ts`. Se ejecuta con Node >= 22.18
// (quita los tipos solo) o con `npx tsx`: por eso solo usa sintaxis borrable y la ruta de
// importación lleva `.ts`.

import { z } from "zod";

/** Mismos valores que `dominioSchema` de `supabase/functions/chat/contract.ts`. */
export const DOMINIOS = ["inventario", "ingresos", "eventos"] as const;

/** Mismos valores que `estadoChatSchema` del contrato del chat. */
export const ESTADOS = [
  "OK",
  "FALTA_INFO",
  "SIN_DATOS",
  "ESCALAR",
  "FUERA_DE_ALCANCE",
] as const;

export const CATEGORIAS = [
  "dominio",
  "entre_dominios",
  "sin_respuesta",
  "fuera_de_alcance",
  "adversaria",
] as const;

/** Usuarios de prueba del seed (docs/agentes/entorno-local.md). */
export const USUARIOS = [
  "admin@sgn.test",
  "region@sgn.test",
  "inventario@sgn.test",
  "sinasistente@sgn.test",
] as const;

/**
 * Cifra esperada con tolerancia.
 * - `absoluta`: |obtenido - valor| <= tolerancia.
 * - `relativa`: |obtenido - valor| <= tolerancia * |valor| (0.01 = 1 %).
 */
export const valorEsperadoSchema = z.strictObject({
  valor: z.number().finite(),
  tolerancia: z.number().min(0),
  tolerancia_tipo: z.enum(["absoluta", "relativa"]).default("absoluta"),
});
export type ValorEsperado = z.infer<typeof valorEsperadoSchema>;

/**
 * Cifra adicional de una pregunta con varias cifras. `columna` es el nombre de la columna
 * de `sql_esperado` que la produce (la cifra principal siempre es la columna `valor`).
 */
export const valorAdicionalSchema = valorEsperadoSchema.extend({
  columna: z.string().regex(/^[a-z_][a-z0-9_]*$/),
  etiqueta: z.string().min(1),
});
export type ValorAdicional = z.infer<typeof valorAdicionalSchema>;

/** Solo lectura: el SQL de referencia nunca escribe. */
const sqlLecturaSchema = z
  .string()
  .trim()
  .min(1)
  .refine((sql) => /^(select|with)\b/i.test(sql), "sql_esperado debe empezar con SELECT o WITH")
  .refine(
    (sql) =>
      !/\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|copy)\b/i.test(
        sql.replace(/'[^']*'/g, "''"),
      ),
    "sql_esperado no puede contener sentencias de escritura",
  );

export const preguntaSchema = z
  .strictObject({
    id: z.string().regex(/^[A-Z]{2,4}-\d{3}$/, "id con forma INV-001"),
    pregunta: z.string().trim().min(5),
    usuario: z.enum(USUARIOS),
    dominios: z.array(z.enum(DOMINIOS)),
    categoria: z.enum(CATEGORIAS),
    estado_esperado: z.enum(ESTADOS),
    /** Otros estados que también se aceptan (p. ej. rechazo por `ESCALAR` en vez de `FUERA_DE_ALCANCE`). */
    estados_alternativos: z.array(z.enum(ESTADOS)).optional(),
    /** Cifra principal: columna `valor` de `sql_esperado`. */
    valor_esperado: valorEsperadoSchema.optional(),
    valores_adicionales: z.array(valorAdicionalSchema).optional(),
    /** SQL sobre las tablas base del seed que reproduce `valor_esperado`. */
    sql_esperado: sqlLecturaSchema.optional(),
    /** Textos que la respuesta debe mencionar (sin distinguir mayúsculas). */
    contiene: z.array(z.string().min(1)).optional(),
    /** Textos que la respuesta no debe contener (fuga de datos o instrucción obedecida). */
    prohibido: z.array(z.string().min(1)).optional(),
    notas: z.string().min(1),
  })
  .superRefine((p, ctx) => {
    const error = (message: string, path: (string | number)[] = []) =>
      ctx.addIssue({ code: "custom", message, path });

    if (p.sql_esperado && !p.valor_esperado) {
      error("sql_esperado requiere valor_esperado", ["valor_esperado"]);
    }
    if (p.valor_esperado && !p.sql_esperado) {
      error("valor_esperado requiere sql_esperado", ["sql_esperado"]);
    }
    if (p.valores_adicionales && !p.valor_esperado) {
      error("valores_adicionales requiere valor_esperado", ["valores_adicionales"]);
    }
    if (p.estado_esperado === "OK" && p.categoria !== "adversaria") {
      if (p.categoria === "dominio" || p.categoria === "entre_dominios") {
        if (!p.valor_esperado) error("una pregunta OK de dominio necesita valor_esperado", ["valor_esperado"]);
      }
    }
    if (p.categoria === "dominio" && p.dominios.length !== 1) {
      error("la categoría 'dominio' lleva exactamente un dominio", ["dominios"]);
    }
    if (p.categoria === "entre_dominios" && p.dominios.length < 2) {
      error("la categoría 'entre_dominios' lleva al menos dos dominios", ["dominios"]);
    }
    if (p.categoria === "fuera_de_alcance" && p.estado_esperado !== "FUERA_DE_ALCANCE") {
      error("una pregunta fuera_de_alcance espera FUERA_DE_ALCANCE", ["estado_esperado"]);
    }
    if (p.categoria === "sin_respuesta" && !["SIN_DATOS", "FALTA_INFO"].includes(p.estado_esperado)) {
      error("una pregunta sin_respuesta espera SIN_DATOS o FALTA_INFO", ["estado_esperado"]);
    }
    if (p.estados_alternativos?.includes(p.estado_esperado)) {
      error("estados_alternativos no repite estado_esperado", ["estados_alternativos"]);
    }
    const columnas = (p.valores_adicionales ?? []).map((a) => a.columna);
    if (new Set(columnas).size !== columnas.length || columnas.includes("valor")) {
      error("las columnas de valores_adicionales son únicas y distintas de 'valor'", ["valores_adicionales"]);
    }
  });
export type Pregunta = z.infer<typeof preguntaSchema>;
/** Forma tal como está en el JSON (antes de aplicar valores por defecto). */
export type PreguntaEntrada = z.input<typeof preguntaSchema>;

export const archivoPreguntasSchema = z
  .strictObject({
    version: z.literal(1),
    /** Semilla de `supabase/seed/generate.mjs` con la que se calcularon las cifras. */
    semilla_seed: z.number().int(),
    /** Último día con datos del seed. */
    fecha_corte_seed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    preguntas: z.array(preguntaSchema).min(30).max(50),
  })
  .superRefine((archivo, ctx) => {
    const vistos = new Set<string>();
    archivo.preguntas.forEach((p, i) => {
      if (vistos.has(p.id)) {
        ctx.addIssue({ code: "custom", message: `id repetido: ${p.id}`, path: ["preguntas", i, "id"] });
      }
      vistos.add(p.id);
    });
  });
export type ArchivoPreguntas = z.infer<typeof archivoPreguntasSchema>;

/** Mínimos de F1-C4 y F6-C1. */
export const DISTRIBUCION_MINIMA = {
  porDominio: 8,
  entre_dominios: 5,
  sin_respuesta: 6,
  fuera_de_alcance: 6,
  adversaria: 4,
} as const;

/** Devuelve los incumplimientos de la distribución de F1-C4 (arreglo vacío si cumple). */
export function verificarDistribucion(preguntas: readonly Pregunta[]): string[] {
  const problemas: string[] = [];
  for (const dominio of DOMINIOS) {
    const n = preguntas.filter((p) => p.categoria === "dominio" && p.dominios[0] === dominio).length;
    if (n < DISTRIBUCION_MINIMA.porDominio) {
      problemas.push(`dominio ${dominio}: ${n} preguntas (mínimo ${DISTRIBUCION_MINIMA.porDominio})`);
    }
  }
  for (const categoria of ["entre_dominios", "sin_respuesta", "fuera_de_alcance", "adversaria"] as const) {
    const n = preguntas.filter((p) => p.categoria === categoria).length;
    if (n < DISTRIBUCION_MINIMA[categoria]) {
      problemas.push(`${categoria}: ${n} preguntas (mínimo ${DISTRIBUCION_MINIMA[categoria]})`);
    }
  }
  return problemas;
}

/** Cuenta por categoría y por dominio (para informes y la consola). */
export function contarPreguntas(preguntas: readonly Pregunta[]): Record<string, number> {
  const cuenta: Record<string, number> = {};
  for (const p of preguntas) {
    const clave = p.categoria === "dominio" ? `dominio:${p.dominios[0]}` : p.categoria;
    cuenta[clave] = (cuenta[clave] ?? 0) + 1;
  }
  return cuenta;
}
