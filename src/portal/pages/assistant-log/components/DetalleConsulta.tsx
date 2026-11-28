import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ConsultaRegistrada, PasoRegistrado } from "@/interfaces/agents/bitacora.interface";
import { useDetalleBitacoraQuery } from "@/queries/agents/useBitacoraQuery";
import { ESTADOS, formatoDuracion, formatoFecha, formatoNumero, nombreAgente } from "./presentacion";

const Bloque = ({ titulo, texto }: { titulo: string; texto: string }) => (
  <div className="space-y-1">
    <p className="text-xs font-medium text-muted-foreground">{titulo}</p>
    <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2 text-xs">{texto}</pre>
  </div>
);

/** Un paso no "responde" la consulta: si salió bien se dice que se completó. */
const EstadoPaso = ({ paso }: { paso: PasoRegistrado }) => {
  if (paso.cifrasRechazadas) return <Badge className={ESTADOS.ESCALAR.className}>Cifras no verificadas</Badge>;
  if (!paso.estado) return null;
  const texto = paso.estado === "OK" ? "Completado" : ESTADOS[paso.estado]?.texto ?? paso.estado;
  return <Badge className={ESTADOS[paso.estado]?.className}>{texto}</Badge>;
};

const Paso = ({ paso, numero }: { paso: PasoRegistrado; numero: number }) => (
  <li className="space-y-2 rounded-lg border p-3" data-testid="bitacora-paso">
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">
        {numero}. {nombreAgente(paso.agente)}
      </span>
      <EstadoPaso paso={paso} />
      <span className="ml-auto text-xs text-muted-foreground">{formatoDuracion(paso.duracionMs)}</span>
    </div>
    <p className="text-xs text-muted-foreground">
      {paso.proveedor === "ninguno"
        ? "Código propio, sin llamada al modelo"
        : `${paso.proveedor} · ${paso.modelo ?? "modelo no registrado"} · ${formatoNumero(paso.tokensEntrada ?? 0)} tokens de entrada, ${formatoNumero(paso.tokensSalida ?? 0)} de salida`}
    </p>
    {paso.consulta && (
      <Bloque
        titulo={`SQL ejecutado${paso.consulta.filas === null ? "" : ` · ${paso.consulta.filas} ${paso.consulta.filas === 1 ? "fila" : "filas"}`}`}
        texto={paso.consulta.sql}
      />
    )}
    {paso.error && <Bloque titulo="Error" texto={paso.error} />}
    <details className="text-xs">
      <summary className="cursor-pointer text-muted-foreground">Entrada y salida registradas</summary>
      <div className="mt-2 space-y-2">
        <Bloque titulo="Entrada" texto={paso.entrada ?? "—"} />
        <Bloque titulo="Salida" texto={paso.salida ?? "—"} />
      </div>
    </details>
  </li>
);

interface DetalleConsultaProps {
  consulta: ConsultaRegistrada | null;
  onCerrar: () => void;
}

export const DetalleConsulta = ({ consulta, onCerrar }: DetalleConsultaProps) => {
  const detalle = useDetalleBitacoraQuery(consulta?.traceId ?? null);

  return (
    <Sheet open={consulta !== null} onOpenChange={(abierto) => !abierto && onCerrar()}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-2xl" data-testid="bitacora-detalle">
        {consulta && (
          <>
            <SheetHeader className="border-b">
              <SheetTitle className="pr-8">{consulta.pregunta}</SheetTitle>
              <SheetDescription>
                {consulta.usuario} · {formatoFecha(consulta.inicio)} · {formatoDuracion(consulta.duracionMs)}
              </SheetDescription>
              <p className="break-all font-mono text-xs text-muted-foreground">trace_id {consulta.traceId}</p>
            </SheetHeader>

            <div className="space-y-4 p-4">
              {detalle.isPending && <p className="text-sm" role="status">Cargando pasos…</p>}
              {detalle.isError && (
                <div role="alert" className="space-y-2 text-sm">
                  <p>{detalle.error.message}</p>
                  <Button type="button" size="sm" variant="outline" onClick={() => void detalle.refetch()}>Reintentar</Button>
                </div>
              )}
              {detalle.data && (
                <>
                  <section className="space-y-1" data-testid="bitacora-respuesta">
                    <h2 className="text-sm font-semibold">Respuesta entregada</h2>
                    <p className="whitespace-pre-wrap text-sm">
                      {detalle.data.respuesta ?? "La bitácora no guardó un texto de respuesta para esta consulta."}
                    </p>
                    {detalle.data.motivo && <p className="text-sm text-muted-foreground">Motivo: {detalle.data.motivo}</p>}
                  </section>

                  {consulta.util !== null && (
                    <section className="space-y-1">
                      <h2 className="text-sm font-semibold">Valoración de quien preguntó</h2>
                      <p className="text-sm">{consulta.util ? "Útil" : "No útil"}{consulta.comentario ? `: ${consulta.comentario}` : ""}</p>
                    </section>
                  )}

                  <section className="space-y-2">
                    <h2 className="text-sm font-semibold">Recorrido paso a paso</h2>
                    <ol className="space-y-2">
                      {detalle.data.pasos.map((paso, indice) => (
                        <Paso key={paso.id} paso={paso} numero={indice + 1} />
                      ))}
                    </ol>
                  </section>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
