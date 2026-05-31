import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { Facility } from "@/interfaces/facilities.response"
import type { JobTitle } from "@/interfaces/jobTitle.interface"
import { useAddJobPositionMutation, useJobPositionQuery } from "@/queries/useJobPositionQuery"
import type { JobPositionEmployee } from "@/interfaces/jobPositionEmpoyee"
import type { JobPosition } from "@/interfaces/jobPosition"

const plazasJefe = [
  { id: "1", nombre: "Juan García - Director General" },
  { id: "2", nombre: "María López - Coordinadora Regional" },
  { id: "3", nombre: "Carlos Rodríguez - Jefe de Instalaciones" },
  { id: "4", nombre: "Ana Martínez - Supervisora de Personal" },
  { id: "5", nombre: "Pedro Sánchez - Administrador" },
]

interface Props {
  instalaciones: Facility[];
  puestos: JobTitle[];
}

export function CreatePositionForm({ instalaciones, puestos }: Props) {
  const [instalacion, setInstalacion] = useState("")
  const [puesto, setPuesto] = useState("")
  const [esRegional, setEsRegional] = useState(false)
  const [plazaJefe, setPlazaJefe] = useState("")
  const [cantidad, setCantidad] = useState("1")
  const [isSubmitting, setIsSubmitting] = useState(false)

  
  const { data: plazas = [] } = useJobPositionQuery(instalacion);

const addJobPositionMutation = useAddJobPositionMutation();
  

  const [modalOpen, setModalOpen] = useState(false)
  const [plazaSeleccionada, setPlazaSeleccionada] = useState<JobPositionEmployee | null>(null)
  const [colaboradorSeleccionado, setColaboradorSeleccionado] = useState("")

  const instalacionNombre = instalaciones.find((i) => i.id === instalacion)?.nombre_instalacion || ""

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    const position: Omit<JobPosition, "id"> = {
      instalacion_id: instalacion,
      puesto_id: puesto,
      es_regional: esRegional,
      plaza_jefe_id: plazaJefe,
    }

    const positions = Array.from({ length: parseInt(cantidad) }, () => position)
    
    addJobPositionMutation.mutate(positions)

    alert(
      `Se han creado ${cantidad} plaza(s) exitosamente.\n\nDetalles:\n- Instalación: ${instalacionNombre}\n- Puesto: ${puestos.find((p) => p.id === puesto)?.nombre}\n- Regional: ${esRegional ? "Sí" : "No"}\n- Jefe: ${plazasJefe.find((j) => j.id === plazaJefe)?.nombre}`
    )

    setIsSubmitting(false)
    handleReset()
  }

  const handleReset = () => {
    setPuesto("")
    setEsRegional(false)
    setPlazaJefe("")
    setCantidad("1")
  }

  const handlePlazaClick = (plaza: JobPositionEmployee) => {
    setPlazaSeleccionada(plaza)
    setColaboradorSeleccionado("")
    setModalOpen(true)
  }

  const handleAsignarColaborador = () => {
    if (!plazaSeleccionada || !colaboradorSeleccionado) return

    // const colaborador = colaboradores.find((c) => c.id === colaboradorSeleccionado)
    // if (!colaborador) return

    // setPlazasData((prev) => ({
    //   ...prev,
    //   [instalacion]: prev[instalacion].map((p) =>
    //     p.id === plazaSeleccionada.id ? { ...p, ocupante: colaborador.nombre } : p
    //   ),
    // }))

    // setModalOpen(false)
    // setPlazaSeleccionada(null)
    // setColaboradorSeleccionado("")
  }

  const isFormValid = puesto && plazaJefe && parseInt(cantidad) > 0

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Selección de Instalación */}
      <Card>
        <CardHeader>
          <CardTitle>Seleccionar Instalación</CardTitle>
          <CardDescription>
            Primero seleccione la instalación deportiva donde se crearán las plazas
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
                    <SelectTrigger id="puesto">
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
                    <SelectTrigger id="plazaJefe">
                      <SelectValue placeholder="Seleccione el jefe directo" />
                    </SelectTrigger>
                    <SelectContent>
                      {plazas.map((j) => (
                        <SelectItem key={j.id} value={j.id}>
                          {j.puesto}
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
                      className="flex w-full items-center justify-between rounded-lg border bg-background p-3 text-left transition-colors hover:bg-muted/50"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium">{plaza.puesto}</span>
                        <span
                          className={`text-xs ${plaza.nombres ? "text-muted-foreground" : "text-amber-600"}`}
                        >
                          {plaza.nombres || "Vacante"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* {plaza.esRegional && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                            Regional
                          </span>
                        )} */}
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
                <p className="text-sm text-muted-foreground">Plaza seleccionada</p>
                <p className="font-medium">{plazaSeleccionada.puesto}</p>
                {/* {plazaSeleccionada.ocupante && (
                  <p className="text-sm text-muted-foreground">
                    Ocupante actual: {plazaSeleccionada.ocupante}
                  </p>
                )} */}
              </div>

              <div className="space-y-2">
                <Label htmlFor="colaborador">Colaborador</Label>
                <Select
                  value={colaboradorSeleccionado}
                  onValueChange={setColaboradorSeleccionado}
                >
                  <SelectTrigger id="colaborador">
                    <SelectValue placeholder="Seleccione un colaborador" />
                  </SelectTrigger>
                  <SelectContent>
                    {/* {colaboradores.map((c) => (
                      <SelectItem key={c.id} value={c.id} disabled={!c.disponible}>
                        <span className="flex items-center gap-2">
                          {c.nombres} {c.apellidos}
                          <span className="text-xs text-muted-foreground">
                            - {c.puesto}
                          </span>
                          {!c.disponible && (
                            <span className="text-xs text-red-500">(No disponible)</span>
                          )}
                        </span>
                      </SelectItem>
                    ))} */}
                  </SelectContent>
                </Select>
              </div>

              {colaboradorSeleccionado && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <p className="text-sm text-muted-foreground">Se asignará</p>
                  <p className="font-medium">
                    {/* {colaboradores.find((c) => c.id === colaboradorSeleccionado)?.nombres} {colaboradores.find((c) => c.id === colaboradorSeleccionado)?.apellidos} */}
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
  )
}
