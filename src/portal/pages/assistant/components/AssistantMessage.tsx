import { useId, useState, type FormEvent } from "react";
import { Send } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatResponse, EstadoChat } from "@/features/agents/chat.contract";
import { FeedbackForm } from "./FeedbackForm";

const ETIQUETAS_ESTADO: Record<EstadoChat, { texto: string; className: string }> = {
  OK: {
    texto: "Respuesta",
    className: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100",
  },
  FALTA_INFO: {
    texto: "Falta información",
    className: "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100",
  },
  SIN_DATOS: {
    texto: "Sin datos",
    className: "bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100",
  },
  ESCALAR: {
    texto: "Escalado a una persona",
    className: "bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-100",
  },
  FUERA_DE_ALCANCE: {
    texto: "Fuera de alcance",
    className: "bg-violet-100 text-violet-900 dark:bg-violet-900/50 dark:text-violet-100",
  },
};

interface AssistantMessageProps {
  respuesta: ChatResponse;
  /** Solo el último mensaje puede recibir la respuesta a una pregunta de aclaración. */
  puedeResponder?: boolean;
  onResponder?: (texto: string) => void;
}

const ResponderFaltante = ({ faltante, onResponder }: { faltante: string; onResponder: (texto: string) => void }) => {
  const [texto, setTexto] = useState("");
  const id = useId();

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const limpio = texto.trim();
    if (!limpio) return;
    onResponder(limpio);
  };

  return (
    <form onSubmit={enviar} className="flex flex-col gap-2 sm:flex-row sm:items-end" data-testid="asistente-responder">
      <div className="flex-1 space-y-1">
        <label htmlFor={id} className="text-xs font-medium">
          Tu respuesta: {faltante}
        </label>
        <Input
          id={id}
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
          autoFocus
          maxLength={500}
          data-testid="asistente-responder-campo"
        />
      </div>
      <Button type="submit" size="sm" disabled={texto.trim().length === 0} data-testid="asistente-responder-enviar">
        <Send aria-hidden="true" />
        Responder
      </Button>
    </form>
  );
};

export const AssistantMessage = ({ respuesta, puedeResponder = false, onResponder }: AssistantMessageProps) => {
  const etiqueta = ETIQUETAS_ESTADO[respuesta.estado];

  return (
    <article
      className="max-w-[85%] space-y-2 rounded-lg border bg-card p-3 text-card-foreground shadow-sm"
      aria-label={`Respuesta del asistente: ${etiqueta.texto}`}
      data-testid="asistente-respuesta"
      data-estado={respuesta.estado}
    >
      <Badge className={etiqueta.className} data-testid="asistente-estado">{etiqueta.texto}</Badge>

      {respuesta.respuesta && <p className="whitespace-pre-wrap text-sm">{respuesta.respuesta}</p>}

      {respuesta.estado === "SIN_DATOS" && (
        <p className="text-sm text-muted-foreground" data-testid="asistente-sin-datos">
          No encontré registros con ese filtro. Prueba con otro periodo o instalación.
        </p>
      )}

      {respuesta.estado === "FUERA_DE_ALCANCE" && (
        <p className="text-sm text-muted-foreground" data-testid="asistente-fuera-alcance">
          Puedo ayudarte con preguntas sobre inventario, ingresos y eventos.
        </p>
      )}

      {respuesta.estado === "ESCALAR" && (
        <div
          className="rounded-md border border-red-300 bg-red-50 p-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100"
          data-testid="asistente-escalado"
        >
          <p>Una persona del equipo dará seguimiento a tu consulta.</p>
          <p className="mt-1 text-xs">
            Código de seguimiento: <code data-testid="asistente-trace-id">{respuesta.trace_id}</code>
          </p>
        </div>
      )}

      {respuesta.faltante && (
        <p className="text-sm text-amber-900 dark:text-amber-200" data-testid="asistente-faltante">
          <span className="font-medium">Falta: </span>{respuesta.faltante}
        </p>
      )}
      {respuesta.estado === "FALTA_INFO" && respuesta.faltante && puedeResponder && onResponder && (
        <ResponderFaltante faltante={respuesta.faltante} onResponder={onResponder} />
      )}

      {respuesta.consultas.length > 0 && (
        <details className="text-xs" data-testid="asistente-consultas">
          <summary className="cursor-pointer text-muted-foreground">
            Consultas ejecutadas ({respuesta.consultas.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {respuesta.consultas.map((consulta, indice) => (
              <li key={`${consulta.dominio}-${indice}`} className="space-y-1">
                <p className="text-muted-foreground" data-testid="asistente-filas">
                  {consulta.dominio} · {consulta.filas} {consulta.filas === 1 ? "fila" : "filas"}
                </p>
                <pre className="overflow-x-auto rounded bg-muted p-2 text-foreground">
                  <code data-testid="asistente-sql">{consulta.sql}</code>
                </pre>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="text-[11px] text-muted-foreground">{(respuesta.duracion_ms / 1000).toFixed(1)} s</p>

      <FeedbackForm traceId={respuesta.trace_id} />
    </article>
  );
};
