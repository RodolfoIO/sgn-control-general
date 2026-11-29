import { useState, type FormEvent, type ReactNode } from "react";
import { ClipboardList, RefreshCw, ThumbsDown, ThumbsUp } from "lucide-react";

import { CONSULTAS_POR_PAGINA } from "@/api/agents/bitacora.api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  ConsultaRegistrada,
  EstadoRegistro,
  FiltrosBitacora,
  ResumenBitacora,
} from "@/interfaces/agents/bitacora.interface";
import { useBitacoraQuery } from "@/queries/agents/useBitacoraQuery";
import { DetalleConsulta } from "../components/DetalleConsulta";
import { ESTADOS, formatoDuracion, formatoFecha, formatoNumero } from "../components/presentacion";

const SIN_FILTROS: FiltrosBitacora = { desde: "", hasta: "", estado: "", texto: "", valoracion: "" };
const CLASE_SELECT = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

const Campo = ({ etiqueta, children }: { etiqueta: string; children: ReactNode }) => (
  <label className="flex min-w-0 flex-col gap-1 text-xs font-medium">
    {etiqueta}
    {children}
  </label>
);

const Indicador = ({ titulo, valor, nota, testid }: { titulo: string; valor: string; nota?: string; testid: string }) => (
  <Card data-testid={testid}>
    <CardContent className="space-y-1">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className="text-2xl font-semibold">{valor}</p>
      {nota && <p className="text-xs text-muted-foreground">{nota}</p>}
    </CardContent>
  </Card>
);

const Resumen = ({ resumen }: { resumen: ResumenBitacora }) => (
  <section aria-label="Resumen" className="space-y-2">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Indicador testid="bitacora-total" titulo="Consultas" valor={formatoNumero(resumen.total)} />
      <Indicador
        testid="bitacora-latencia"
        titulo="Tiempo de respuesta (mediana)"
        valor={formatoDuracion(resumen.p50Ms)}
        nota={`95 % en menos de ${formatoDuracion(resumen.p95Ms)}`}
      />
      <Indicador
        testid="bitacora-valoraciones"
        titulo="Valoraciones"
        valor={`${resumen.utiles} útiles`}
        nota={`${resumen.noUtiles} no útiles`}
      />
      <Indicador
        testid="bitacora-costo"
        titulo="Costo estimado del modelo"
        valor={resumen.usdEstimado === null ? "Sin gasto" : `US$ ${resumen.usdEstimado.toFixed(4)}`}
        nota={`${formatoNumero(resumen.tokensEntrada + resumen.tokensSalida)} tokens`}
      />
    </div>
    <ul className="flex flex-wrap gap-2" aria-label="Consultas por resultado">
      {(Object.keys(ESTADOS) as EstadoRegistro[])
        .filter((estado) => resumen.porEstado[estado])
        .map((estado) => (
          <li key={estado}>
            <Badge className={ESTADOS[estado].className}>
              {ESTADOS[estado].texto}: {resumen.porEstado[estado]}
            </Badge>
          </li>
        ))}
    </ul>
  </section>
);

const Tabla = ({ consultas, onAbrir }: { consultas: ConsultaRegistrada[]; onAbrir: (consulta: ConsultaRegistrada) => void }) => (
  <div className="overflow-x-auto rounded-lg border bg-card">
    <table className="w-full min-w-[760px] text-sm">
      <thead className="border-b text-left text-xs text-muted-foreground">
        <tr>
          {["Fecha", "Usuario", "Pregunta", "Resultado", "Duración", "Valoración", ""].map((titulo, indice) => (
            <th key={indice} scope="col" className="px-3 py-2 font-medium">
              {titulo || <span className="sr-only">Acciones</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {consultas.map((consulta) => (
          <tr key={consulta.traceId} className="border-b last:border-0" data-testid="bitacora-fila">
            <td className="whitespace-nowrap px-3 py-2">{formatoFecha(consulta.inicio)}</td>
            <td className="px-3 py-2">
              <p>{consulta.usuario}</p>
              {consulta.correo && <p className="text-xs text-muted-foreground">{consulta.correo}</p>}
            </td>
            <td className="max-w-sm px-3 py-2"><p className="line-clamp-2">{consulta.pregunta}</p></td>
            <td className="px-3 py-2">
              {consulta.estado && <Badge className={ESTADOS[consulta.estado]?.className}>{ESTADOS[consulta.estado]?.texto}</Badge>}
            </td>
            <td className="whitespace-nowrap px-3 py-2">{formatoDuracion(consulta.duracionMs)}</td>
            <td className="px-3 py-2">
              {consulta.util === true && <ThumbsUp className="size-4 text-emerald-600" role="img" aria-label="Útil" />}
              {consulta.util === false && <ThumbsDown className="size-4 text-red-600" role="img" aria-label="No útil" />}
              {consulta.util === null && <span className="text-muted-foreground">—</span>}
            </td>
            <td className="px-3 py-2 text-right">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onAbrir(consulta)}
                aria-label={`Ver detalle: ${consulta.pregunta}`}
              >
                Ver detalle
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const AssistantLogPage = () => {
  const [borrador, setBorrador] = useState<FiltrosBitacora>(SIN_FILTROS);
  const [filtros, setFiltros] = useState<FiltrosBitacora>(SIN_FILTROS);
  const [pagina, setPagina] = useState(0);
  const [seleccion, setSeleccion] = useState<ConsultaRegistrada | null>(null);
  const bitacora = useBitacoraQuery(filtros, pagina);

  const cambiar = <K extends keyof FiltrosBitacora>(campo: K, valor: FiltrosBitacora[K]) =>
    setBorrador((previo) => ({ ...previo, [campo]: valor }));

  const filtrar = (evento: FormEvent) => {
    evento.preventDefault();
    setPagina(0);
    setFiltros(borrador);
  };

  const limpiar = () => {
    setBorrador(SIN_FILTROS);
    setFiltros(SIN_FILTROS);
    setPagina(0);
  };

  const datos = bitacora.data;
  const total = datos?.resumen.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / CONSULTAS_POR_PAGINA));

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <ClipboardList className="size-5" aria-hidden="true" />
            Bitácora del asistente
          </h1>
          <p className="text-sm text-muted-foreground">
            Cada consulta hecha al asistente, con su respuesta, el SQL ejecutado y lo que hizo cada agente.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => void bitacora.refetch()} disabled={bitacora.isFetching}>
          <RefreshCw aria-hidden="true" className={bitacora.isFetching ? "animate-spin" : undefined} />
          Actualizar
        </Button>
      </header>

      {datos?.consultas.some((consulta) => consulta.esSimulada) && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100" data-testid="bitacora-aviso-simulado">
          Hay consultas atendidas por el proveedor simulado: sirven para validar el recorrido y los controles, no la
          calidad de las respuestas del modelo real.
        </p>
      )}

      <form onSubmit={filtrar} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6" aria-label="Filtros">
        <Campo etiqueta="Desde">
          <Input type="date" value={borrador.desde} max={borrador.hasta || undefined} onChange={(e) => cambiar("desde", e.target.value)} />
        </Campo>
        <Campo etiqueta="Hasta">
          <Input type="date" value={borrador.hasta} min={borrador.desde || undefined} onChange={(e) => cambiar("hasta", e.target.value)} />
        </Campo>
        <Campo etiqueta="Resultado">
          <select aria-label="Resultado" className={CLASE_SELECT} value={borrador.estado} onChange={(e) => cambiar("estado", e.target.value as FiltrosBitacora["estado"])}>
            <option value="">Todos</option>
            {(Object.keys(ESTADOS) as EstadoRegistro[]).map((estado) => (
              <option key={estado} value={estado}>{ESTADOS[estado].texto}</option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Valoración">
          <select aria-label="Valoración" className={CLASE_SELECT} value={borrador.valoracion} onChange={(e) => cambiar("valoracion", e.target.value as FiltrosBitacora["valoracion"])}>
            <option value="">Todas</option>
            <option value="util">Útil</option>
            <option value="no_util">No útil</option>
            <option value="sin">Sin valorar</option>
          </select>
        </Campo>
        <Campo etiqueta="Buscar">
          <Input type="search" placeholder="Pregunta o trace_id" value={borrador.texto} onChange={(e) => cambiar("texto", e.target.value)} />
        </Campo>
        <div className="flex items-end gap-2">
          <Button type="submit">Filtrar</Button>
          <Button type="button" variant="ghost" onClick={limpiar}>Limpiar</Button>
        </div>
      </form>

      {bitacora.isPending && <p role="status" className="text-sm">Cargando bitácora…</p>}

      {bitacora.isError && (
        <div role="alert" className="space-y-2 rounded-md border border-red-300 p-3 text-sm" data-testid="bitacora-error">
          <p>{bitacora.error.message}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void bitacora.refetch()}>Reintentar</Button>
        </div>
      )}

      {datos && !bitacora.isError && (
        <>
          <Resumen resumen={datos.resumen} />
          {datos.consultas.length === 0 ? (
            <p className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground" data-testid="bitacora-vacia">
              No hay consultas registradas con esos filtros.
            </p>
          ) : (
            <Tabla consultas={datos.consultas} onAbrir={setSeleccion} />
          )}
          {total > CONSULTAS_POR_PAGINA && (
            <nav className="flex items-center justify-end gap-2 text-sm" aria-label="Paginación">
              <span>Página {pagina + 1} de {paginas}</span>
              <Button type="button" size="sm" variant="outline" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
              <Button type="button" size="sm" variant="outline" disabled={pagina + 1 >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</Button>
            </nav>
          )}
        </>
      )}

      <DetalleConsulta consulta={seleccion} onCerrar={() => setSeleccion(null)} />
    </div>
  );
};

export default AssistantLogPage;
