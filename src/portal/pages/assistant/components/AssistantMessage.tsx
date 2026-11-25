import { Badge } from "@/components/ui/badge";
import type { ChatResponse, EstadoChat } from "@/features/agents/chat.contract";

const ETIQUETAS_ESTADO: Record<EstadoChat, { texto: string; className: string }> = {
  OK: { texto: "Respuesta", className: "bg-emerald-100 text-emerald-800" },
  FALTA_INFO: { texto: "Falta información", className: "bg-amber-100 text-amber-800" },
  SIN_DATOS: { texto: "Sin datos", className: "bg-slate-200 text-slate-800" },
  ESCALAR: { texto: "Escalado a una persona", className: "bg-red-100 text-red-800" },
  FUERA_DE_ALCANCE: { texto: "Fuera de alcance", className: "bg-violet-100 text-violet-800" },
};

interface AssistantMessageProps {
  respuesta: ChatResponse;
}

export const AssistantMessage = ({ respuesta }: AssistantMessageProps) => {
  const etiqueta = ETIQUETAS_ESTADO[respuesta.estado];

  return (
    <article
      className="max-w-[85%] space-y-2 rounded-lg border bg-white p-3 shadow-sm"
      data-testid="asistente-respuesta"
      data-estado={respuesta.estado}
    >
      <Badge className={etiqueta.className} data-testid="asistente-estado">{etiqueta.texto}</Badge>
      {respuesta.respuesta && <p className="whitespace-pre-wrap text-sm">{respuesta.respuesta}</p>}
      {respuesta.faltante && (
        <p className="text-sm text-amber-800" data-testid="asistente-faltante">
          <span className="font-medium">Falta: </span>{respuesta.faltante}
        </p>
      )}
      {respuesta.consultas.length > 0 && (
        <details className="text-xs" data-testid="asistente-consultas">
          <summary className="cursor-pointer text-muted-foreground">
            Consultas ejecutadas ({respuesta.consultas.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {respuesta.consultas.map((consulta, indice) => (
              <li key={`${consulta.dominio}-${indice}`} className="space-y-1">
                <p className="text-muted-foreground">{consulta.dominio} · {consulta.filas} filas</p>
                <pre className="overflow-x-auto rounded bg-slate-100 p-2"><code>{consulta.sql}</code></pre>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-[11px] text-muted-foreground">{(respuesta.duracion_ms / 1000).toFixed(1)} s</p>
    </article>
  );
};
