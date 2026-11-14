// Grafo de la Fase 2: un solo nodo, eco → fin.

import { nodoEco } from "../agents/eco/nodo.ts";
import type { Grafo } from "./types.ts";

export const GRAFO_ECO: Grafo = {
  inicio: "eco",
  nodos: { eco: nodoEco },
  transiciones: { eco: () => "fin" },
};
