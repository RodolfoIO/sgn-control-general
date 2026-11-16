import type { Dominio, EstadoAgente } from "../contract.ts";
import type { ResultadoDominio } from "./types.ts";

export interface CombinacionDominios {
  estado: EstadoAgente;
  resultadosConDatos: ResultadoDominio[];
  dominiosSinDatos: Dominio[];
}

export function combinarResultadosDominios(
  resultados: readonly ResultadoDominio[],
): CombinacionDominios {
  if (resultados.length === 0) {
    throw new Error("El plan debe incluir al menos un dominio");
  }

  const resultadosConDatos = resultados.filter(
    ({ estado }) => estado === "OK",
  );
  const dominiosSinDatos = resultados
    .filter(({ estado }) => estado === "SIN_DATOS")
    .map(({ dominio }) => dominio);

  if (resultados.some(({ estado }) => estado === "ESCALAR")) {
    return { estado: "ESCALAR", resultadosConDatos, dominiosSinDatos };
  }
  if (resultados.some(({ estado }) => estado === "FALTA_INFO")) {
    return { estado: "FALTA_INFO", resultadosConDatos, dominiosSinDatos };
  }
  if (resultadosConDatos.length === 0) {
    return { estado: "SIN_DATOS", resultadosConDatos, dominiosSinDatos };
  }

  return { estado: "OK", resultadosConDatos, dominiosSinDatos };
}
