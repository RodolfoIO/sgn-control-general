import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Bot, Loader2, RotateCcw, Send, Square } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { LIMITES_PETICION, type ChatResponse, type HistorialItem } from "@/features/agents/chat.contract";
import { ChatClientError } from "@/features/agents/chatErrors";
import { esModoSimulado } from "@/features/agents/chatSimulado";
import { useChatMutation } from "@/queries/agents/useChatMutation";
import { AssistantMessage } from "../components/AssistantMessage";

type Turno =
  | { id: string; rol: "usuario"; texto: string }
  | { id: string; rol: "asistente"; respuesta: ChatResponse }
  | {
      id: string;
      rol: "error";
      mensaje: string;
      cancelado: boolean;
      reintentable: boolean;
      pregunta: string;
      historial: HistorialItem[];
    };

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
  const controlador = useRef<AbortController | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const conversacion = useRef<HTMLElement>(null);

  const preguntaLimpia = pregunta.trim();
  const puedeEnviar = preguntaLimpia.length > 0 && !chat.isPending;

  // Cancela la consulta en curso si se sale de la página.
  useEffect(() => () => controlador.current?.abort(), []);

  // Mantiene visible el último mensaje.
  useEffect(() => {
    conversacion.current?.scrollTo?.({ top: conversacion.current.scrollHeight });
  }, [turnos, chat.isPending]);

  const consultar = (texto: string, historial: HistorialItem[]) => {
    const abortador = new AbortController();
    controlador.current = abortador;
    chat.mutate(
      { pregunta: texto, historial, signal: abortador.signal },
      {
        onSuccess: (respuesta) =>
          setTurnos((previos) => [...previos, { id: respuesta.trace_id, rol: "asistente", respuesta }]),
        onError: (error) => {
          const cliente = error instanceof ChatClientError ? error : null;
          setTurnos((previos) => [
            ...previos,
            {
              id: crypto.randomUUID(),
              rol: "error",
              mensaje: error.message,
              cancelado: cliente?.codigo === "CANCELADO",
              reintentable: cliente?.reintentable ?? true,
              pregunta: texto,
              historial,
            },
          ]);
        },
      },
    );
  };

  const enviar = (texto: string) => {
    const limpio = texto.trim();
    if (!limpio || chat.isPending) return;
    const historial = aHistorial(turnos);
    setTurnos((previos) => [...previos, { id: crypto.randomUUID(), rol: "usuario", texto: limpio }]);
    consultar(limpio, historial);
  };

  const enviarDesdeCampo = () => {
    if (!puedeEnviar) return;
    enviar(preguntaLimpia);
    setPregunta("");
  };

  const reintentar = (turno: Extract<Turno, { rol: "error" }>) => {
    if (chat.isPending) return;
    setTurnos((previos) => previos.filter((previo) => previo.id !== turno.id));
    consultar(turno.pregunta, turno.historial);
  };

  const cancelar = () => {
    controlador.current?.abort();
    campo.current?.focus();
  };

  const alEnviar = (evento: FormEvent) => {
    evento.preventDefault();
    enviarDesdeCampo();
  };

  const alPresionarTecla = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    if (evento.key === "Enter" && !evento.shiftKey && !evento.nativeEvent.isComposing) {
      evento.preventDefault();
      enviarDesdeCampo();
    }
  };

  const ultimo = turnos.at(-1);

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col gap-4 p-4">
      <Card className="flex min-h-0 flex-1 flex-col">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="size-5" aria-hidden="true" />
            <h1 className="text-base font-semibold">Asistente de consultas</h1>
            {esModoSimulado() && (
              <Badge variant="outline" data-testid="asistente-simulado">Modo simulado</Badge>
            )}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Pregunta en lenguaje natural sobre inventario, ingresos o eventos.
          </p>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col gap-4">
          <section
            ref={conversacion}
            role="log"
            aria-label="Conversación"
            aria-live="polite"
            aria-relevant="additions"
            className="flex min-h-64 flex-1 flex-col gap-3 overflow-y-auto rounded-md bg-muted/40 p-3"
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
              if (turno.rol === "asistente") {
                return (
                  <AssistantMessage
                    key={turno.id}
                    respuesta={turno.respuesta}
                    puedeResponder={turno === ultimo && !chat.isPending}
                    onResponder={enviar}
                  />
                );
              }
              return (
                <div
                  key={turno.id}
                  role={turno.cancelado ? "status" : "alert"}
                  className="flex max-w-[85%] flex-wrap items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100"
                  data-testid={turno.cancelado ? "asistente-cancelado" : "asistente-error"}
                >
                  <span>{turno.mensaje}</span>
                  {turno.reintentable && (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => reintentar(turno)}
                      disabled={chat.isPending}
                      data-testid="asistente-reintentar"
                    >
                      <RotateCcw aria-hidden="true" />
                      Reintentar
                    </Button>
                  )}
                </div>
              );
            })}
            {chat.isPending && (
              <div className="flex items-center gap-3 text-sm text-muted-foreground" role="status" data-testid="asistente-cargando">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Consultando…</span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={cancelar}
                  data-testid="asistente-cancelar"
                >
                  <Square aria-hidden="true" />
                  Cancelar
                </Button>
              </div>
            )}
          </section>

          <form onSubmit={alEnviar} className="flex flex-col gap-2" aria-busy={chat.isPending}>
            <label htmlFor="asistente-pregunta" className="sr-only">Pregunta</label>
            <Textarea
              id="asistente-pregunta"
              ref={campo}
              value={pregunta}
              onChange={(evento) => setPregunta(evento.target.value)}
              onKeyDown={alPresionarTecla}
              maxLength={LIMITES_PETICION.preguntaMax}
              placeholder="Escribe tu pregunta… (Enter envía, Mayús+Enter nueva línea)"
              rows={3}
              aria-describedby="asistente-contador"
            />
            <div className="flex items-center justify-between">
              <span id="asistente-contador" className="text-xs text-muted-foreground">
                {pregunta.length}/{LIMITES_PETICION.preguntaMax}
              </span>
              <Button type="submit" disabled={!puedeEnviar}>
                <Send className="size-4" aria-hidden="true" />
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
