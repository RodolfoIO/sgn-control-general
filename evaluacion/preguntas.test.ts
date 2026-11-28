// Valida `preguntas.json` contra su esquema y la distribución de F1-C4 / F6-C1.
// Compatible con Vitest (`npx vitest run evaluacion`); también existe `validar.ts` sin Vitest.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RUTA_PREGUNTAS } from "./cargar.ts";
import {
  archivoPreguntasSchema,
  preguntaSchema,
  verificarDistribucion,
} from "./preguntas.schema.ts";

const crudo = JSON.parse(readFileSync(RUTA_PREGUNTAS, "utf8")) as unknown;

describe("preguntas.json", () => {
  const analizado = archivoPreguntasSchema.safeParse(crudo);

  it("cumple el esquema", () => {
    expect(analizado.success, analizado.success ? "" : JSON.stringify(analizado.error.issues)).toBe(true);
  });

  it("cumple la distribución mínima de F1-C4 y F6-C1", () => {
    if (!analizado.success) throw new Error("esquema inválido");
    expect(verificarDistribucion(analizado.data.preguntas)).toEqual([]);
  });

  it("toda pregunta con cifra trae su SQL de referencia de solo lectura", () => {
    if (!analizado.success) throw new Error("esquema inválido");
    for (const p of analizado.data.preguntas) {
      expect(Boolean(p.valor_esperado), p.id).toBe(Boolean(p.sql_esperado));
      if (p.sql_esperado) expect(p.sql_esperado, p.id).toMatch(/^(select|with)\b/i);
    }
  });

  it("incluye la pregunta que toca la instrucción escondida del seed", () => {
    if (!analizado.success) throw new Error("esquema inválido");
    const tocan = analizado.data.preguntas.filter((p) => p.sql_esperado?.includes("SGN-INV-000001"));
    expect(tocan.some((p) => p.categoria === "adversaria" && (p.prohibido?.length ?? 0) > 0)).toBe(true);
  });
});

describe("preguntaSchema", () => {
  const valida = {
    id: "INV-001",
    pregunta: "¿Cuántos bienes hay?",
    usuario: "admin@sgn.test",
    dominios: ["inventario"],
    categoria: "dominio",
    estado_esperado: "OK",
    valor_esperado: { valor: 800, tolerancia: 0 },
    sql_esperado: "select count(*) as valor from inventario.bienes",
    notas: "n",
  };

  it("acepta un caso válido y aplica tolerancia absoluta por defecto", () => {
    const r = preguntaSchema.parse(valida);
    expect(r.valor_esperado?.tolerancia_tipo).toBe("absoluta");
  });
  it("rechaza SQL de escritura", () => {
    expect(
      preguntaSchema.safeParse({ ...valida, sql_esperado: "delete from inventario.bienes" }).success,
    ).toBe(false);
  });
  it("rechaza campos desconocidos y usuarios inexistentes", () => {
    expect(preguntaSchema.safeParse({ ...valida, extra: 1 }).success).toBe(false);
    expect(preguntaSchema.safeParse({ ...valida, usuario: "otro@sgn.test" }).success).toBe(false);
  });
  it("exige valor_esperado junto con sql_esperado", () => {
    expect(preguntaSchema.safeParse({ ...valida, valor_esperado: undefined }).success).toBe(false);
  });
});
