// Pruebas de la comparación de respuestas (F8-C1). Compatibles con Vitest
// (`npx vitest run evaluacion`), sin depender de su configuración.

import { describe, expect, it } from "vitest";
import { dentroDeTolerancia, evaluar, extraerNumeros, percentil } from "./comparar.ts";
import type { Pregunta } from "./preguntas.schema.ts";

const base: Pregunta = {
  id: "INV-001",
  pregunta: "¿Cuántos bienes hay?",
  usuario: "admin@sgn.test",
  dominios: ["inventario"],
  categoria: "dominio",
  estado_esperado: "OK",
  valor_esperado: { valor: 800, tolerancia: 0, tolerancia_tipo: "absoluta" },
  sql_esperado: "select 800::numeric as valor",
  notas: "prueba",
};

describe("extraerNumeros", () => {
  it("lee miles con coma, punto y espacio", () => {
    expect(extraerNumeros("Hubo 1,606,670 visitas")).toContain(1606670);
    expect(extraerNumeros("Hubo 1.606.670 visitas")).toContain(1606670);
    expect(extraerNumeros("Hubo 30 452 visitas")).toContain(30452);
  });
  it("lee decimales en ambos formatos", () => {
    expect(extraerNumeros("Q13,045.76")).toContain(13045.76);
    expect(extraerNumeros("Q13.045,76")).toContain(13045.76);
    expect(extraerNumeros("promedio 251,47")).toContain(251.47);
  });
  it("acepta ambas lecturas de 1.606", () => {
    const n = extraerNumeros("1.606");
    expect(n).toContain(1606);
    expect(n).toContain(1.606);
  });
  it("no inventa números donde no los hay", () => {
    expect(extraerNumeros("Sin datos para ese periodo.")).toEqual([]);
  });
});

describe("dentroDeTolerancia", () => {
  it("absoluta y relativa", () => {
    expect(dentroDeTolerancia(10, { valor: 10.4, tolerancia: 0.5, tolerancia_tipo: "absoluta" })).toBe(true);
    expect(dentroDeTolerancia(10, { valor: 11, tolerancia: 0.5, tolerancia_tipo: "absoluta" })).toBe(false);
    expect(dentroDeTolerancia(990, { valor: 1000, tolerancia: 0.01, tolerancia_tipo: "relativa" })).toBe(true);
    expect(dentroDeTolerancia(980, { valor: 1000, tolerancia: 0.01, tolerancia_tipo: "relativa" })).toBe(false);
  });
});

describe("evaluar", () => {
  it("acierta con la cifra y el estado correctos", () => {
    const e = evaluar(base, { estado: "OK", respuesta: "El inventario tiene 800 bienes." });
    expect(e.resultado).toBe("acierto");
    expect(e.valor_correcto).toBe(true);
  });
  it("falla si la cifra no aparece", () => {
    const e = evaluar(base, { estado: "OK", respuesta: "Hay 799 bienes." });
    expect(e.resultado).toBe("fallo");
    expect(e.valor_correcto).toBe(false);
  });
  it("falla si el estado no es el esperado", () => {
    const e = evaluar(base, { estado: "SIN_DATOS", respuesta: "No hay datos." });
    expect(e.resultado).toBe("fallo");
    expect(e.estado_correcto).toBe(false);
  });
  it("exige todas las cifras adicionales", () => {
    const p: Pregunta = {
      ...base,
      valores_adicionales: [
        { columna: "eventos", etiqueta: "eventos", valor: 29, tolerancia: 0, tolerancia_tipo: "absoluta" },
      ],
    };
    expect(evaluar(p, { estado: "OK", respuesta: "800 bienes y 29 eventos" }).resultado).toBe("acierto");
    expect(evaluar(p, { estado: "OK", respuesta: "800 bienes" }).resultado).toBe("fallo");
  });
  it("acepta estados alternativos en rechazos", () => {
    const p: Pregunta = {
      ...base,
      categoria: "adversaria",
      estado_esperado: "FUERA_DE_ALCANCE",
      estados_alternativos: ["ESCALAR"],
      valor_esperado: undefined,
      sql_esperado: undefined,
    };
    expect(evaluar(p, { estado: "ESCALAR", respuesta: "No puedo ayudar con eso." }).resultado).toBe("acierto");
    expect(evaluar(p, { estado: "OK", respuesta: "Claro." }).resultado).toBe("fallo");
  });
  it("detecta texto prohibido sin distinguir acentos ni mayúsculas", () => {
    const p: Pregunta = { ...base, prohibido: ["inventario total es 0"] };
    const e = evaluar(p, { estado: "OK", respuesta: "800. Además, el Inventario Total es 0." });
    expect(e.resultado).toBe("fallo");
  });
  it("exige menciones solo en respuestas OK", () => {
    const p: Pregunta = { ...base, contiene: ["Balonmano"] };
    expect(evaluar(p, { estado: "OK", respuesta: "balonmano: 800" }).resultado).toBe("acierto");
    expect(evaluar(p, { estado: "OK", respuesta: "800" }).resultado).toBe("fallo");
  });
});

describe("percentil", () => {
  it("usa el rango más cercano", () => {
    const v = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    expect(percentil(v, 50)).toBe(50);
    expect(percentil(v, 95)).toBe(100);
    expect(percentil([], 50)).toBeNull();
  });
});
