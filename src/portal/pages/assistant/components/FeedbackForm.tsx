import { useId, useState } from "react";
import { Check, ThumbsDown, ThumbsUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useValoracionMutation } from "@/queries/agents/useValoracionMutation";

interface FeedbackFormProps {
  traceId: string;
}

/** Valoración útil / no útil con comentario opcional (RPC `agentes_valorar`). */
export const FeedbackForm = ({ traceId }: FeedbackFormProps) => {
  const [util, setUtil] = useState<boolean | null>(null);
  const [comentario, setComentario] = useState("");
  const valoracion = useValoracionMutation();
  const idComentario = useId();

  if (valoracion.isSuccess) {
    return (
      <p
        role="status"
        className="flex items-center gap-1 text-xs text-muted-foreground"
        data-testid="valoracion-gracias"
      >
        <Check className="size-3" aria-hidden="true" />
        Gracias por tu valoración.
      </p>
    );
  }

  const enviar = () => {
    if (util === null || valoracion.isPending) return;
    valoracion.mutate({ traceId, util, comentario });
  };

  return (
    <div className="space-y-2 border-t pt-2" data-testid="asistente-valoracion">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground" id={`${idComentario}-titulo`}>
          ¿Te sirvió esta respuesta?
        </span>
        <Button
          type="button"
          size="xs"
          variant={util === true ? "default" : "outline"}
          aria-pressed={util === true}
          onClick={() => setUtil(true)}
          data-testid="valoracion-util"
        >
          <ThumbsUp aria-hidden="true" />
          Útil
        </Button>
        <Button
          type="button"
          size="xs"
          variant={util === false ? "default" : "outline"}
          aria-pressed={util === false}
          onClick={() => setUtil(false)}
          data-testid="valoracion-no-util"
        >
          <ThumbsDown aria-hidden="true" />
          No útil
        </Button>
      </div>

      {util !== null && (
        <div className="space-y-2">
          <label htmlFor={idComentario} className="text-xs text-muted-foreground">
            Comentario (opcional)
          </label>
          <Textarea
            id={idComentario}
            value={comentario}
            onChange={(evento) => setComentario(evento.target.value)}
            maxLength={500}
            rows={2}
            className="min-h-0 text-sm"
            data-testid="valoracion-comentario"
          />
          <Button
            type="button"
            size="sm"
            onClick={enviar}
            disabled={valoracion.isPending}
            data-testid="valoracion-enviar"
          >
            {valoracion.isPending ? "Enviando…" : "Enviar valoración"}
          </Button>
        </div>
      )}

      {valoracion.isError && (
        <p role="alert" className="text-xs text-destructive" data-testid="valoracion-error">
          {valoracion.error.message} Puedes volver a enviarla.
        </p>
      )}
    </div>
  );
};
