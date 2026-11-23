import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Bot, Loader2, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { LIMITES_PETICION, type ChatResponse, type HistorialItem } from "@/features/agents/chat.contract";
import { useChatMutation } from "@/queries/agents/useChatMutation";
import { AssistantMessage } from "../components/AssistantMessage";

type Turno =
  | { id: string; rol: "usuario"; texto: string }
  | { id: string; rol: "asistente"; respuesta: ChatResponse }
  | { id: string; rol: "error"; mensaje: string };

const aHistorial = (turnos: Turno[]): HistorialItem[] =>
  turnos.flatMap((turno): HistorialItem[] => {
    if (turno.rol === "usuario") return [{ rol: "usuario", texto: turno.texto }];
    if (turno.rol === "asistente" && turno.respuesta.respuesta) {
      return [{ rol: "asistente", texto: turno.respuesta.respuesta }];
    }
    return [];
  });

const AssistantPage = () => {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [pregunta, setPregunta] = useState("");
  const chat = useChatMutation();

  const preguntaLimpia = pregunta.trim();
  const puedeEnviar = preguntaLimpia.length > 0 && !chat.isPending;

  const enviar = () => {
    if (!puedeEnviar) return;
    const historial = aHistorial(turnos);
    setTurnos((previos) => [...previos, { id: crypto.randomUUID(), rol: "usuario", texto: preguntaLimpia }]);
    setPregunta("");
    chat.mutate(
      { pregunta: preguntaLimpia, historial },
      {
        onSuccess: (respuesta) =>
          setTurnos((previos) => [...previos, { id: respuesta.trace_id, rol: "asistente", respuesta }]),
        onError: (error) =>
          setTurnos((previos) => [...previos, { id: crypto.randomUUID(), rol: "error", mensaje: error.message }]),
      },
    );
  };

  const alEnviar = (evento: FormEvent) => {
    evento.preventDefault();
    enviar();
  };

  const alPresionarTecla = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    if (evento.key === "Enter" && !evento.shiftKey) {
      evento.preventDefault();
      enviar();
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col gap-4 p-4">
      <Card className="flex min-h-0 flex-1 flex-col">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="size-5" />
            Asistente de consultas
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Pregunta en lenguaje natural sobre inventario, ingresos o eventos.
          </p>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col gap-4">
          <section
            aria-label="Conversación"
            aria-live="polite"
            className="flex min-h-64 flex-1 flex-col gap-3 overflow-y-auto rounded-md bg-slate-50 p-3"
            data-testid="asistente-conversacion"
          >
            {turnos.length === 0 && (
              <p className="m-auto text-sm text-muted-foreground">Aún no hay preguntas.</p>
            )}
            {turnos.map((turno) => {
              if (turno.rol === "usuario") {
                return (
                  <p
                    key={turno.id}
                    className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
                    data-testid="asistente-pregunta"
                  >
                    {turno.texto}
                  </p>
                );
              }
              if (turno.rol === "asistente") return <AssistantMessage key={turno.id} respuesta={turno.respuesta} />;
              return (
                <p
                  key={turno.id}
                  role="alert"
                  className="max-w-[85%] rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                  data-testid="asistente-error"
                >
                  {turno.mensaje}
                </p>
              );
            })}
            {chat.isPending && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="asistente-cargando">
                <Loader2 className="size-4 animate-spin" />
                Consultando…
              </p>
            )}
          </section>

          <form onSubmit={alEnviar} className="flex flex-col gap-2">
            <label htmlFor="asistente-pregunta" className="sr-only">Pregunta</label>
            <Textarea
              id="asistente-pregunta"
              value={pregunta}
              onChange={(evento) => setPregunta(evento.target.value)}
              onKeyDown={alPresionarTecla}
              maxLength={LIMITES_PETICION.preguntaMax}
              placeholder="Escribe tu pregunta…"
              rows={3}
              disabled={chat.isPending}
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                {pregunta.length}/{LIMITES_PETICION.preguntaMax}
              </span>
              <Button type="submit" disabled={!puedeEnviar}>
                <Send className="size-4" />
                Enviar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default AssistantPage;
