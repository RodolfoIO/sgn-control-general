// Verifica que cada `sql_esperado` de `preguntas.json` reproduce su `valor_esperado`
// sobre una base PostgreSQL. Corre como superusuario: no aplica RLS, por eso las preguntas
// de usuarios con alcance limitado filtran la región explícitamente en el SQL.
//
//   node evaluacion/verificar-esperadas.ts [--url <postgres-url>] [--ids A,B]
//
// La URL sale de --url o de DATABASE_URL; si no se indica, usa
// postgresql://postgres:postgres@localhost:54322/postgres.
//
// Termina con código 1 si alguna cifra no coincide.

import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { cargarPreguntas, RAIZ } from "./cargar.ts";
import { dentroDeTolerancia } from "./comparar.ts";
import type { Pregunta } from "./preguntas.schema.ts";

const { values: a } = parseArgs({
  options: {
    url: { type: "string" },
    ids: { type: "string" },
  },
});

function urlPostgres(): string {
  if (a.url) return a.url;
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  return "postgresql://postgres:postgres@localhost:54322/postgres";
}

/** Ejecuta el SQL esperado y devuelve la única fila como objeto. */
function consultar(sql: string): Record<string, unknown> {
  const limpio = sql.trim().replace(/;+\s*$/, "");
  const envuelto = `select row_to_json(t) from (${limpio}) t`;
  const banderas = ["-X", "-A", "-t", "-q", "-v", "ON_ERROR_STOP=1", "-c", envuelto];
  const salida = execFileSync("psql", [urlPostgres(), ...banderas], { cwd: RAIZ, encoding: "utf8" });
  const lineas = salida.split("\n").filter((l) => l.trim() !== "");
  if (lineas.length !== 1) throw new Error(`se esperaba 1 fila y llegaron ${lineas.length}`);
  return JSON.parse(lineas[0]) as Record<string, unknown>;
}

const { preguntas } = cargarPreguntas();
const ids = a.ids?.split(",").map((s) => s.trim());
const conSql = preguntas.filter((p: Pregunta) => p.sql_esperado && (!ids || ids.includes(p.id)));

console.log(`Verificando ${conSql.length} consultas esperadas.`);
let fallos = 0;
for (const p of conSql) {
  try {
    const fila = consultar(p.sql_esperado as string);
    const comparaciones = [
      { etiqueta: "valor", columna: "valor", esperado: p.valor_esperado! },
      ...(p.valores_adicionales ?? []).map((v) => ({ etiqueta: v.etiqueta, columna: v.columna, esperado: v })),
    ];
    const errores: string[] = [];
    for (const c of comparaciones) {
      const obtenido = Number(fila[c.columna]);
      if (!Number.isFinite(obtenido)) errores.push(`${c.etiqueta}: columna ${c.columna} no numérica (${String(fila[c.columna])})`);
      else if (!dentroDeTolerancia(obtenido, c.esperado)) {
        errores.push(`${c.etiqueta}: SQL devolvió ${obtenido}, esperado ${c.esperado.valor} (±${c.esperado.tolerancia})`);
      }
    }
    if (errores.length === 0) console.log(`OK    ${p.id}`);
    else {
      fallos++;
      console.log(`FALLO ${p.id}\n        ${errores.join("\n        ")}`);
    }
  } catch (e) {
    fallos++;
    console.log(`ERROR ${p.id}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
  }
}
console.log(fallos === 0 ? `\nTodas las cifras se reproducen (${conSql.length}).` : `\n${fallos} de ${conSql.length} no coinciden.`);
process.exitCode = fallos === 0 ? 0 : 1;
