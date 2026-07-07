import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useAddJobPositionMutation,
  useJobPositionEmployeeMutation,
  useJobPositionQuery,
  useRenglonQuery,
} from "@/queries/personal/useJobPositionQuery";
import type { JobPosition } from "@/interfaces/personal/jobPosition";
import { useCollaboratorsQuery } from "@/queries/personal/useCollaboratorQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useJobTitleQuery } from "@/queries/personal/useJobTitleQuery";
import type {
  ColaboradorPlaza,
  ColaboradorPlazaDetalle,
} from "@/interfaces/personal/jobPositionEmpoyee";
import { toast } from "sonner";

export function CreatePositionForm() {
  const [instalacion, setInstalacion] = useState("");
  const [puesto, setPuesto] = useState("");
  const [esRegional, setEsRegional] = useState(false);
  const [plazaJefe, setPlazaJefe] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fechaInicio, setFechaInicio] = useState("");
  const [renglonSeleccionado, setRenglonSeleccionado] = useState("");

  
  const { data: instalaciones = [] } = useFacilitiesQuery();

  const { data: puestos = [] } = useJobTitleQuery();

  const { data: plazas = [] } = useJobPositionQuery(instalacion);

  const { data: colaboradores = [] } = useCollaboratorsQuery();

  const addJobPositionMutation = useAddJobPositionMutation();

  const jobPositionEmployeeMutation = useJobPositionEmployeeMutation();

  const { data: renglones = [] } = useRenglonQuery();

  const [modalOpen, setModalOpen] = useState(false);
  const [plazaSeleccionada, setPlazaSeleccionada] =
    useState<ColaboradorPlazaDetalle | null>(null);
  const [colaboradorSeleccionado, setColaboradorSeleccionado] = useState("");

  const instalacionNombre =
    instalaciones.find((i) => i.id === instalacion)?.nombre_instalacion || "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const position: Omit<JobPosition, "id"> = {
      instalacion_id: instalacion,
      puesto_id: puesto,
      es_regional: esRegional,
      plaza_jefe_id: plazaJefe,
    };

    const positions = Array.from(
      { length: parseInt(cantidad) },
      () => position,
    );

    addJobPositionMutation.mutate(positions);

    toast(`Se han creado ${cantidad} plaza(s) exitosamente.`);

    setIsSubmitting(false);
    handleReset();
  };

  const handleReset = () => {
    setPuesto("");
    setEsRegional(false);
    setPlazaJefe("");
    setCantidad("1");
  };

  const handlePlazaClick = (plaza: ColaboradorPlazaDetalle) => {
    if (plaza.nombres) return;
    setPlazaSeleccionada(plaza);
    setColaboradorSeleccionado("");
    setModalOpen(true);
  };

  const handleAsignarColaborador = () => {
    if (!plazaSeleccionada || !colaboradorSeleccionado) return;
    const payload: Omit<ColaboradorPlaza, "id"> = {
      plaza_id: plazaSeleccionada.id,
      colaborador_id: colaboradorSeleccionado,
      fecha_inicio: fechaInicio,
      renglon_id: renglonSeleccionado,
    };

    jobPositionEmployeeMutation.mutate(payload);

    setModalOpen(false);
    setPlazaSeleccionada(null);
    setColaboradorSeleccionado("");
    setRenglonSeleccionado("");
    setFechaInicio("");
  };
  const isFormValid = puesto && plazaJefe && parseInt(cantidad) > 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Selección de Instalación */}
      <Card>
        <CardHeader>
          <CardTitle>Seleccionar Instalación</CardTitle>
          <CardDescription>
            Primero seleccione la instalación deportiva donde se crearán las
            plazas
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Select value={instalacion} onValueChange={setInstalacion}>
            <SelectTrigger className="w-full max-w-md">
              <SelectValue placeholder="Seleccione una instalación" />
            </SelectTrigger>
            <SelectContent>
              {instalaciones.map((i) => (
                <SelectItem key={i.id} value={i.id}>
                  {i.nombre_instalacion}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Contenido principal - Solo visible si hay instalación seleccionada */}
      {instalacion && (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Formulario de Crear Plaza */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Crear Nueva Plaza</CardTitle>
              <CardDescription>
                Complete los datos para crear plazas en {instalacionNombre}
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="puesto">Puesto</Label>
                  <Select value={puesto} onValueChange={setPuesto}>
                    <SelectTrigger id="puesto" className="w-full">
                      <SelectValue placeholder="Seleccione un puesto" />
                    </SelectTrigger>
                    <SelectContent>
                      {puestos.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="regional">Plaza Regional</Label>
                    <p className="text-sm text-muted-foreground">
                      Activar si la plaza tiene alcance regional
                    </p>
                  </div>
                  <Switch
                    id="regional"
                    checked={esRegional}
                    onCheckedChange={setEsRegional}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="plazaJefe">Plaza del Jefe</Label>
                  <Select value={plazaJefe} onValueChange={setPlazaJefe}>
                    <SelectTrigger id="plazaJefe" className="w-full">
                      <SelectValue placeholder="Seleccione el jefe directo" />
                    </SelectTrigger>
                    <SelectContent>
                      {[...plazas]
                        .sort((a, b) => a.puesto.localeCompare(b.puesto))
                        .map((j) => (
                          <SelectItem key={j.id} value={j.id}>
                            {j.puesto}{" "}
                            {j.nombres
                              ? `- ${j.nombres} ${j.apellidos}`
                              : "- Vacante"}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cantidad">Cantidad de Plazas</Label>
                  <Input
                    id="cantidad"
                    type="number"
                    min="1"
                    max="100"
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                    placeholder="Ingrese la cantidad"
                    className="max-w-32"
                  />
                  <p className="text-sm text-muted-foreground">
                    Número de plazas a crear con la misma configuración
                  </p>
                </div>
              </CardContent>

              <div className="flex justify-end gap-3 border-t px-6 py-4">
                <Button type="button" variant="outline" onClick={handleReset}>
                  Limpiar
                </Button>
                <Button type="submit" disabled={!isFormValid || isSubmitting}>
                  {isSubmitting
                    ? "Creando..."
                    : `Crear ${parseInt(cantidad) > 1 ? `${cantidad} Plazas` : "Plaza"}`}
                </Button>
              </div>
            </form>
          </Card>

          {/* Card de Plazas Existentes */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Plazas Existentes</CardTitle>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {plazas.length}
                </span>
              </div>
              <CardDescription>
                Haga clic en una plaza para asignar un colaborador
              </CardDescription>
            </CardHeader>
            <CardContent>
              {plazas.length > 0 ? (
                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {plazas.map((plaza) => (
                    <button
                      key={plaza.id}
                      type="button"
                      onClick={() => handlePlazaClick(plaza)}
                      className={`flex w-full items-center justify-between rounded-lg border bg-background p-3 text-left transition-colors hover:bg-muted/50 ${plaza.nombres ? "cursor-not-allowed" : "cursor-pointer"}`}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium">
                          {plaza.puesto}
                        </span>
                        <span
                          className={`text-xs ${plaza.nombres ? "text-muted-foreground" : "text-amber-600"}`}
                        >
                          {plaza.nombres
                            ? `${plaza.nombres} ${plaza.apellidos ? plaza.apellidos : ""}`
                            : "Vacante"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            plaza.nombres
                              ? "bg-green-100 text-green-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {plaza.nombres ? "Ocupada" : "Vacante"}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Esta instalación no tiene plazas registradas.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal para Asignar Colaborador */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Asignar Colaborador</DialogTitle>
            <DialogDescription>
              Seleccione un colaborador para asignar a esta plaza
            </DialogDescription>
          </DialogHeader>

          {plazaSeleccionada && (
            <div className="space-y-4 py-2">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-sm text-muted-foreground">
                  Plaza seleccionada
                </p>
                <p className="font-medium">{plazaSeleccionada.puesto}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="colaborador">Colaborador</Label>
                <Select
                  value={colaboradorSeleccionado}
                  onValueChange={setColaboradorSeleccionado}
                >
                  <SelectTrigger id="colaborador" className="w-full">
                    <SelectValue placeholder="Seleccione un colaborador" />
                  </SelectTrigger>
                  <SelectContent>
                    {colaboradores.filter(c => c.puesto == null).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="flex items-center gap-2">
                          {c.nombres} {c.apellidos}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="fechaInicio">Fecha de Inicio</Label>
                <Input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="renglon">Renglón</Label>
                <Select
                  value={renglonSeleccionado}
                  onValueChange={setRenglonSeleccionado}
                >
                  <SelectTrigger id="renglon" className="w-full">
                    <SelectValue placeholder="Seleccione un renglón" />
                  </SelectTrigger>
                  <SelectContent>
                    {renglones.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        <span className="flex items-center gap-2">
                          {r.renglon}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {colaboradorSeleccionado && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <p className="text-sm text-muted-foreground">Se asignará</p>
                  <p className="font-medium">
                    {
                      colaboradores.find(
                        (c) => c.id === colaboradorSeleccionado,
                      )?.nombres
                    }{" "}
                    {
                      colaboradores.find(
                        (c) => c.id === colaboradorSeleccionado,
                      )?.apellidos
                    }
                  </p>
                  <p className="text-sm text-muted-foreground">
                    a la plaza de {plazaSeleccionada.puesto}
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleAsignarColaborador}
              disabled={!colaboradorSeleccionado}
            >
              Asignar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
