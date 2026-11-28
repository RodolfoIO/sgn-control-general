import { useMemo, useState } from "react";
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
  useAvailableJobPositionsQuery,
  useDeactivateJobPositionMutation,
  useJobPositionEmployeeMutation,
  useJobPositionQuery,
  useRenglonQuery,
  useUpdateJobPositionMutation,
} from "@/queries/personal/useJobPositionQuery";
import type {
  JobPosition,
  JobPositionUpdate,
} from "@/interfaces/personal/jobPosition";
import { useCollaboratorsQuery } from "@/queries/personal/useCollaboratorQuery";
import { useActiveFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useJobTitleQuery } from "@/queries/personal/useJobTitleQuery";
import type {
  ColaboradorPlaza,
  ColaboradorPlazaDetalle,
} from "@/interfaces/personal/jobPositionEmpoyee";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { getErrorMessage } from "@/lib/getErrorMessage";
import { useAuthStore } from "@/store/auth.store";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";

type CreatePositionFormProps = {
  canDelete: boolean;
  canEdit: boolean;
};

export function CreatePositionForm({
  canDelete,
  canEdit,
}: CreatePositionFormProps) {
  const user = useAuthStore((state) => state.user);
  const [instalacion, setInstalacion] = useState("");
  const [puesto, setPuesto] = useState("");
  const [esRegional, setEsRegional] = useState(false);
  const [plazaJefe, setPlazaJefe] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fechaInicio, setFechaInicio] = useState("");
  const [renglonSeleccionado, setRenglonSeleccionado] = useState("");
  const [plazaParaDesactivar, setPlazaParaDesactivar] =
    useState<ColaboradorPlazaDetalle | null>(null);
  const [plazaParaEditar, setPlazaParaEditar] =
    useState<ColaboradorPlazaDetalle | null>(null);
  const [puestoEditado, setPuestoEditado] = useState("");
  const [plazaJefeEditada, setPlazaJefeEditada] = useState("");
  const [esRegionalEditada, setEsRegionalEditada] = useState(false);

  
  const { data: activeFacilities = [] } = useActiveFacilitiesQuery();
  const instalaciones = useMemo(
    () => getFacilitiesAvailableToUser(activeFacilities, user),
    [activeFacilities, user],
  );

  const { data: puestos = [] } = useJobTitleQuery();

  const { data: plazas = [] } = useJobPositionQuery(instalacion);
  const { data: plazasDisponibles = [] } = useAvailableJobPositionsQuery(
    instalacion,
    fechaInicio,
  );

  const { data: colaboradores = [] } = useCollaboratorsQuery();

  const addJobPositionMutation = useAddJobPositionMutation();

  const jobPositionEmployeeMutation = useJobPositionEmployeeMutation();

  const deactivateJobPositionMutation = useDeactivateJobPositionMutation();
  const updateJobPositionMutation = useUpdateJobPositionMutation();

  const { data: renglones = [] } = useRenglonQuery();

  const [modalOpen, setModalOpen] = useState(false);
  const [plazaSeleccionada, setPlazaSeleccionada] =
    useState<ColaboradorPlazaDetalle | null>(null);
  const [colaboradorSeleccionado, setColaboradorSeleccionado] = useState("");
  const canAssign = canEdit || canDelete;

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
      es_activo: true,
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
    if (!canAssign) return;
    setPlazaSeleccionada(plaza);
    setColaboradorSeleccionado("");
    setModalOpen(true);
  };

  const handleAsignarColaborador = async () => {
    if (!plazaSeleccionada || !colaboradorSeleccionado) return;
    const payload: Omit<ColaboradorPlaza, "id"> = {
      plaza_id: plazaSeleccionada.id,
      colaborador_id: colaboradorSeleccionado,
      fecha_inicio: fechaInicio,
      renglon_id: renglonSeleccionado,
    };

    try {
      await jobPositionEmployeeMutation.mutateAsync(payload);
      setModalOpen(false);
      setPlazaSeleccionada(null);
      setColaboradorSeleccionado("");
      setRenglonSeleccionado("");
      setFechaInicio("");
      toast.success("La plaza fue asignada y el historial quedó actualizado.");
    } catch (error) {
      toast.error(getErrorMessage(error, "No fue posible asignar la plaza."));
    }
  };
  const isFormValid = puesto && plazaJefe && parseInt(cantidad) > 0;
  const disponibilidadPlazaSeleccionada = plazasDisponibles.find(
    (plaza) => plaza.id === plazaSeleccionada?.id,
  );

  const handleDesactivarPlaza = async () => {
    if (!canDelete || !plazaParaDesactivar) return;

    try {
      await deactivateJobPositionMutation.mutateAsync(plazaParaDesactivar.id);
      if (plazaJefe === plazaParaDesactivar.id) {
        setPlazaJefe("");
      }
      toast.success("La plaza fue desactivada correctamente.");
      setPlazaParaDesactivar(null);
    } catch {
      toast.error("No fue posible desactivar la plaza.");
    }
  };

  const handleEditarPlaza = (plaza: ColaboradorPlazaDetalle) => {
    setPlazaParaEditar(plaza);
    setPuestoEditado(plaza.puesto_id);
    setPlazaJefeEditada(plaza.plaza_jefe_id ?? "none");
    setEsRegionalEditada(plaza.es_regional);
  };

  const handleGuardarEdicion = async () => {
    if (!canEdit || !plazaParaEditar || !puestoEditado) return;

    const updates: JobPositionUpdate = {
      puesto_id: puestoEditado,
      plaza_jefe_id: plazaJefeEditada === "none" ? null : plazaJefeEditada,
      es_regional: esRegionalEditada,
    };

    try {
      await updateJobPositionMutation.mutateAsync({
        id: plazaParaEditar.id,
        updates,
      });
      setPlazaParaEditar(null);
      toast.success("La información de la plaza fue actualizada.");
    } catch {
      toast.error("No fue posible actualizar la plaza.");
    }
  };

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
                Seleccione una plaza y una fecha para asignar o transferir un
                colaborador.
                {canEdit && " Use el lápiz para editar su información."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {plazas.length > 0 ? (
                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {plazas.map((plaza) => (
                    <div
                      key={plaza.id}
                      className="flex w-full items-center gap-2 rounded-lg border bg-background p-2 transition-colors hover:bg-muted/50"
                    >
                      <button
                        type="button"
                        onClick={() => handlePlazaClick(plaza)}
                        className={`flex min-w-0 flex-1 items-center justify-between p-1 text-left ${canAssign ? "cursor-pointer" : "cursor-default"}`}
                      >
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="truncate text-sm font-medium">
                            {plaza.puesto}
                          </span>
                          <span
                            className={`truncate text-xs ${plaza.nombres ? "text-muted-foreground" : "text-amber-600"}`}
                          >
                            {plaza.nombres
                              ? `${plaza.nombres} ${plaza.apellidos ? plaza.apellidos : ""}`
                              : "Vacante"}
                            {plaza.proxima_fecha_inicio
                              ? ` · Programada: ${plaza.proximo_nombres ?? ""} ${plaza.proximo_apellidos ?? ""} desde ${plaza.proxima_fecha_inicio}`
                              : ""}
                          </span>
                        </div>
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${
                            plaza.nombres
                              ? "bg-green-100 text-green-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {plaza.nombres ? "Ocupada" : "Vacante"}
                        </span>
                      </button>
                      {canEdit && (
                        <Button
                          aria-label={`Editar plaza ${plaza.puesto}`}
                          onClick={() => handleEditarPlaza(plaza)}
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <Pencil className="size-4" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          aria-label={`Desactivar plaza ${plaza.puesto}`}
                          className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setPlazaParaDesactivar(plaza)}
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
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
                {fechaInicio && disponibilidadPlazaSeleccionada && (
                  <p className="text-xs text-muted-foreground">
                    {disponibilidadPlazaSeleccionada.disponible
                      ? "Disponible en la fecha seleccionada"
                      : `Ocupada por ${disponibilidadPlazaSeleccionada.ocupante_nombres ?? ""} ${disponibilidadPlazaSeleccionada.ocupante_apellidos ?? ""}`}
                  </p>
                )}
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
                    {colaboradores.filter((c) => c.es_activo).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="flex items-center gap-2">
                          {c.nombres} {c.apellidos}
                          {c.puesto ? ` · Actual: ${c.puesto}` : " · Sin plaza"}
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
                    {colaboradores.find(
                      (item) => item.id === colaboradorSeleccionado,
                    )?.colaborador_plaza_id
                      ? ". Su plaza actual se cerrará el día anterior."
                      : "."}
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
              disabled={
                !colaboradorSeleccionado ||
                !fechaInicio ||
                !renglonSeleccionado ||
                disponibilidadPlazaSeleccionada?.disponible !== true ||
                jobPositionEmployeeMutation.isPending
              }
            >
              {jobPositionEmployeeMutation.isPending
                ? "Guardando..."
                : "Asignar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(plazaParaEditar)}
        onOpenChange={(open) => !open && setPlazaParaEditar(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar plaza</DialogTitle>
            <DialogDescription>
              Actualice el puesto, la jefatura directa o el alcance regional.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="puesto-editado">Puesto</Label>
              <Select value={puestoEditado} onValueChange={setPuestoEditado}>
                <SelectTrigger id="puesto-editado" className="w-full">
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
            <div className="space-y-2">
              <Label htmlFor="plaza-jefe-editada">Plaza del jefe</Label>
              <Select
                value={plazaJefeEditada}
                onValueChange={setPlazaJefeEditada}
              >
                <SelectTrigger id="plaza-jefe-editada" className="w-full">
                  <SelectValue placeholder="Seleccione el jefe directo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin jefe asignado</SelectItem>
                  {plazas
                    .filter((j) => j.id !== plazaParaEditar?.id)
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
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label htmlFor="regional-editada">Plaza regional</Label>
                <p className="text-sm text-muted-foreground">
                  Indica si tiene alcance regional
                </p>
              </div>
              <Switch
                checked={esRegionalEditada}
                id="regional-editada"
                onCheckedChange={setEsRegionalEditada}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => setPlazaParaEditar(null)}
              variant="outline"
            >
              Cancelar
            </Button>
            <Button
              disabled={!puestoEditado || updateJobPositionMutation.isPending}
              onClick={handleGuardarEdicion}
            >
              {updateJobPositionMutation.isPending
                ? "Guardando..."
                : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(plazaParaDesactivar)}
        onOpenChange={(open) => !open && setPlazaParaDesactivar(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desactivar plaza</DialogTitle>
            <DialogDescription>
              La plaza de {plazaParaDesactivar?.puesto} dejará de aparecer en
              los listados y no podrá seleccionarse para nuevas asignaciones.
              Esta acción no elimina su historial.
            </DialogDescription>
          </DialogHeader>
          {plazaParaDesactivar?.nombres && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
              Esta plaza está ocupada por {plazaParaDesactivar.nombres}{" "}
              {plazaParaDesactivar.apellidos}. Verifique la asignación antes de
              continuar.
            </p>
          )}
          <DialogFooter>
            <Button
              disabled={deactivateJobPositionMutation.isPending}
              onClick={() => setPlazaParaDesactivar(null)}
              variant="outline"
            >
              Cancelar
            </Button>
            <Button
              disabled={deactivateJobPositionMutation.isPending}
              onClick={handleDesactivarPlaza}
              variant="destructive"
            >
              {deactivateJobPositionMutation.isPending
                ? "Desactivando..."
                : "Desactivar plaza"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
