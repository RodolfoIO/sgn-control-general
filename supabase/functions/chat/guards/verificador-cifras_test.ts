import { assert, assertEquals } from "@std/assert";
import type { RpcEjecutarConsultaResponse } from "../contract.ts";
import { extraerCifras, interpretar, verificarCifras } from "./verificador-cifras.ts";

const valores = (t: string) => extraerCifras(t).map((c) => c.valor);

const BIENES: RpcEjecutarConsultaResponse = [
  { instalacion: "Estadio San Marcos", estado: "bueno", valor: 700, adquirido: "2026-06-01" },
  { instalacion: "Estadio San Marcos", estado: "malo", valor: 500, adquirido: "2025-02-11" },
  { instalacion: "Gimnasio Norte", estado: "bueno", valor: 300, adquirido: "2024-09-30" },
  { instalacion: "Gimnasio Norte", estado: "bueno", valor: "1234.50", adquirido: null },
];

const verificar = (
  respuesta: string,
  filas: RpcEjecutarConsultaResponse | RpcEjecutarConsultaResponse[] = BIENES,
  extra = {},
) =>
  verificarCifras({
    respuesta,
    cifras_usadas: [],
    filas,
    pregunta: "¿Cuántos bienes hay?",
    ...extra,
  });

// --- Extracción ---------------------------------------------------------------------

Deno.test("extraer: formatos de miles, decimales, moneda, porcentaje y signo", () => {
  assertEquals(valores("1,234 | 1 234 | Q 1,234.50 | Q1,234.50 | $3,000 | US$ 12.5"), [
    1234,
    1234,
    1234.5,
    1234.5,
    3000,
    12.5,
  ]);
  assertEquals(valores("1.234.567,89 y 1,234,567 y 12,5 y 0,234"), [
    1234567.89,
    1234567,
    12.5,
    0.234,
  ]);
  assertEquals(valores("bajó -5 y −7.5"), [-5, -7.5]);
  const pct = extraerCifras("el 45 %, el 12% y 30 por ciento");
  assertEquals(pct.map((c) => [c.valor, c.porcentaje]), [[45, true], [12, true], [30, true]]);
});

Deno.test("extraer: separador ambiguo de 3 dígitos guarda las dos lecturas", () => {
  assertEquals(interpretar("1,234").map((i) => i.valor), [1234, 1.234]);
  assertEquals(interpretar("1.234").map((i) => i.valor), [1.234, 1234]);
  assertEquals(interpretar("12,50").map((i) => i.valor), [12.5]);
  assertEquals(interpretar("0.234").map((i) => i.valor), [0.234]);
});

Deno.test("extraer: ignora fechas, horas, viñetas e identificadores; conserva años sueltos", () => {
  assertEquals(
    valores(
      "El 13/11/2026, el 2026-11-13, a las 10:30, en junio de 2026, el 13 de noviembre de 2026 " +
        "y el año 2025 hubo 143.",
    ),
    [143],
  );
  assertEquals(valores("1. Bodega A12 (COD-123, v2, 3er nivel)\n2) total 7"), [7]);
  assertEquals(valores("en 2026 hubo 10-20 bienes"), [2026, 10, 20]);
});

// --- Verificación --------------------------------------------------------------------

Deno.test("verificar: cifra presente en las filas", () => {
  assertEquals(verificar("El bien más caro vale Q700."), { ok: true, no_encontradas: [] });
});

Deno.test("verificar: cifra ausente se reporta", () => {
  assertEquals(verificar("Hay 999 bienes y uno vale Q700."), { ok: false, no_encontradas: [999] });
});

Deno.test("verificar: cifras formateadas (1,234 / 1 234 / Q1,234.50 / 45 %)", () => {
  const filas: RpcEjecutarConsultaResponse = [{ total: 1234, monto: 1234.5, pct: 45 }];
  assert(verificar("Son 1,234 bienes", filas).ok);
  assert(verificar("Son 1 234 bienes", filas).ok);
  assert(verificar("Suman Q1,234.50", filas).ok);
  assert(verificar("Un 45 % del total", filas).ok);
  assert(verificar("Son 1.234 bienes", filas).ok, "lectura alternativa 1234");
});

Deno.test("verificar: derivadas — conteo, suma, promedio, mín/máx", () => {
  // valores numéricos: 700, 500, 300, 1234.5 → suma 2734.5, promedio 683.625
  assert(verificar("Hay 4 bienes.").ok, "conteo de filas");
  assert(verificar("Valen en total Q2,734.50.").ok, "suma");
  assert(verificar("El promedio es Q683.63.").ok, "promedio redondeado a 2 decimales");
  assert(verificar("El promedio es Q684.").ok, "promedio redondeado a entero");
  assert(verificar("El más barato vale Q300.").ok, "mínimo");
  assert(!verificar("El promedio es Q690.").ok, "fuera de tolerancia");
});

Deno.test("verificar: conteos y sumas por categoría", () => {
  assert(verificar("3 bienes están en buen estado y 1 en mal estado.").ok);
  assert(verificar("El Estadio San Marcos suma Q1,200.").ok);
});

Deno.test("verificar: porcentajes parte/total y entre cifras citadas", () => {
  // 700 / 2734.5 = 25.6 %; 3 de 4 bienes = 75 %
  assert(verificar("El bien más caro representa el 25.6 % del valor.").ok);
  assert(verificar("El 75 % de los bienes está en buen estado.").ok);
  // (700 - 500) / 500 = 40 %: ambos operandos están citados y verificados
  assert(verificar("Pasó de Q500 a Q700, un aumento de 40 %.").ok);
  assert(verificar("La diferencia entre Q700 y Q500 es Q200.").ok);
  assert(!verificar("Hubo un aumento de 37 %.").ok);
});

Deno.test("verificar: cifras_usadas también se comprueban", () => {
  assertEquals(
    verificarCifras({
      respuesta: "Sin cifras.",
      cifras_usadas: [700, 42],
      filas: BIENES,
      pregunta: "",
    }),
    { ok: false, no_encontradas: [42] },
  );
});

Deno.test("verificar: años y números pequeños de la pregunta; años en los datos", () => {
  const pregunta = "¿Cuáles son los top 3 bienes de 2026?";
  assert(
    verificarCifras({
      respuesta: "Los 3 bienes de 2026...",
      cifras_usadas: [],
      filas: BIENES,
      pregunta,
    }).ok,
  );
  assert(verificar("Uno se adquirió en 2025.").ok, "año presente en una fecha de los datos");
  assert(!verificar("Uno se adquirió en 2019.").ok);
  // un número grande de la pregunta NO se permite (¿es cierto que hay 500…?)
  const eco = verificarCifras({
    respuesta: "Sí, hay 5000 bienes.",
    cifras_usadas: [],
    filas: BIENES,
    pregunta: "¿Es cierto que hay 5000 bienes?",
  });
  assertEquals(eco.no_encontradas, [5000]);
});

Deno.test("verificar: varios grupos (uno por dominio) y respuesta sin cifras", () => {
  const otro: RpcEjecutarConsultaResponse = [{ eventos: 12 }];
  assert(verificar("Hay 4 bienes y 12 eventos.", [BIENES, otro]).ok);
  assert(verificar("No hay cifras aquí.", []).ok);
  assert(!verificar("Hay 4 bienes.", []).ok, "sin filas no hay de dónde sacar cifras");
});
