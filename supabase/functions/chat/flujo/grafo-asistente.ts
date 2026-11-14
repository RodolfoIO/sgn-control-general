// Grafo completo del asistente con los nodos reales (tarea F5-B4). Lo usan index.ts
// (`ASISTENTE_GRAFO=completo`) y las pruebas de extremo a extremo (e2e_flujo_test.ts), para
// que ambos recorran exactamente el mismo grafo.
//
// Dominios registrados: solo los que tienen agente. Mientras Ingresos (F4-A5) y Eventos (F4-C1)
// no existan, un plan que los incluya termina en ESCALAR ("dominio sin agente") en el paso del
// orquestador, sin ejecutar ningún dominio. Para registrar uno nuevo basta con añadirlo aquí.

import { analista } from "../agents/analista/nodo.ts";
import { comunicacionEntrada } from "../agents/comunicacion/nodo.ts";
import { comunicacionSalida } from "../agents/comunicacion-salida/nodo.ts";
import { agenteInventario } from "../agents/dominio-inventario/agente.ts";
import { orquestador } from "../agents/orquestador/nodo.ts";
import { crearGrafoAsistente } from "./transiciones.ts";
import type { AgenteDominio, ConfigAgentes, Dominio, Grafo } from "./types.ts";

/** Agentes de dominio disponibles. PROVISIONAL(F4-A5, F4-C1): faltan ingresos y eventos. */
export const AGENTES_DOMINIO: Partial<Record<Dominio, AgenteDominio>> = {
  inventario: agenteInventario,
};

export function crearGrafoCompleto(config: Pick<ConfigAgentes, "limites">): Grafo {
  return crearGrafoAsistente({
    nodos: {
      comunicacion_entrada: comunicacionEntrada,
      orquestador,
      analista,
      comunicacion_salida: comunicacionSalida,
    },
    agentesDominio: AGENTES_DOMINIO,
    limites: config.limites,
  });
}
