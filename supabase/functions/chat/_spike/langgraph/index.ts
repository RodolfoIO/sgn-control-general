// Spike F2-B1 (solo como dato para D-010, NO se adopta): ¿carga @langchain/langgraph en
// supabase/edge-runtime:v1.77.4 y compila un grafo de dos nodos?
import { Annotation, END, START, StateGraph } from "npm:@langchain/langgraph@1.5.3";
import "npm:@langchain/core@1.3.1";

Deno.serve(async () => {
  const Estado = Annotation.Root({
    pasos: Annotation<string[]>({ reducer: (a, b) => a.concat(b) }),
  });
  const grafo = new StateGraph(Estado)
    .addNode("a", () => ({ pasos: ["a"] }))
    .addNode("b", () => ({ pasos: ["b"] }))
    .addEdge(START, "a")
    .addEdge("a", "b")
    .addEdge("b", END)
    .compile();
  const salida = await grafo.invoke({ pasos: [] });
  return Response.json({ deno: Deno.version.deno, salida });
});
