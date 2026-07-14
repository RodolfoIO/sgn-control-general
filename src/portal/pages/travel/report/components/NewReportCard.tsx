import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFacilities } from "@/hooks/useFacilities";
import { useViaticos } from "@/hooks/useViaticos";
import type { Facility } from "@/interfaces/facilities.response";
import type { Viatico } from "@/interfaces/viatico.interface";
import { handleDate } from "@/lib/handleDate";
import { textToCompare } from "@/lib/handleString";
import YearSelector from "@/portal/pages/budget/components/YearSelector";
import { useAuthStore } from "@/store/auth.store";
import { useEffect, useMemo, useState } from "react";
import TravelSectionCard from "./TravelSectionCard";
import z from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type { TravelActivity } from "@/interfaces/travelComissions.interface";
import { Pencil, Phone, Trash2, User } from "lucide-react";
import { LoaderModal } from "@/components/loader";

const schema = z.object({
  id: z.string(),
  area_id: z.string(),
  descripcion: z.string(),
  estado: z.string(),
  fecha_fin: z.string(),
});
type FormValues = z.infer<typeof schema>;

const NewReportCard = () => {
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [selectedViatico, setSelectedViatico] = useState<Viatico | null>(null);
  const [activities, setActivities] = useState<TravelActivity[]>([]);
  const [selectedFacility, setSelectedFacility] = useState<Facility | null>(
    null,
  );
  const [open, setOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<TravelActivity>()
  const [editingActivity, setEditingActivity] = useState(null)


  const user = useAuthStore((state) => state.user);
  const { viaticos, isLoading: isLoadingViaticos } = useViaticos();
  const { facilitiesData, isLoading: isLoadingFacilities } = useFacilities();

    let { canEdit, canDelete } = useGetPermissionsByPage("informes comision", user);
  
  useEffect(() => {
    setSelectedViatico(null);
  }, [selectedYear]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      id: "",
      area_id: "",
      descripcion: "",
      estado: "",
      fecha_fin: "",
    },
  });

  const years = useMemo(() => {
    if (!viaticos) return [];

    const years = new Set<number>();
    viaticos.forEach((item) => {
      if (item.anio) {
        years.add(item.anio);
      }
    });

    return [...years].sort((a, b) => b - a);
  }, [viaticos]);

  const filteredFacilities = useMemo(() => {
    if (!facilitiesData || !user) return [];

    const facilitiesToShow = facilitiesData.filter(
      (f) => f.director_colaborador_id === user.colaborador_id,
    );

    if (facilitiesToShow.length <1) return facilitiesData;

    return facilitiesToShow
  }, [facilitiesData]);

  const filteredViaticos = useMemo(() => {
    if (!viaticos || !user) return [];

    return viaticos
      .filter((v) => v.estado_general !== "Anulado")
      .filter((v) => v.anio === selectedYear)
      .filter(
        (v) =>
          textToCompare(v.solicitante) ===
          textToCompare(`${user.apellidos} ${user.nombres}`),
      );
  }, [viaticos, selectedYear, user]);

  const handleEdit = (c:TravelActivity) => console.log(c)

  const handleSave = (data:TravelActivity) => {
    setActivities((prev)=>[...prev,data])
    form.reset()
    setOpen(false);
  }
  return (
    <>
      <YearSelector
        selectedYear={selectedYear}
        setYear={setSelectedYear}
        years={years}
      />

      <div className="space-y-2">
        <Label className="text-xl">Viatico</Label>

        <Select
          value={selectedViatico?.correlativo ?? ""}
          onValueChange={(value) => {
            const viatico = filteredViaticos.find(
              (v) => v.correlativo === value,
            );

            setSelectedViatico(viatico ?? null);
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Seleccionar viatico" />
          </SelectTrigger>

          <SelectContent>
            {filteredViaticos.map((v) => (
              <SelectItem key={v.correlativo} value={v.correlativo}>
                {v.correlativo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {selectedViatico && (
        <Card className="my-6 space-y-3 p-4">
          <div>
            <Label>Correlativo</Label>
            <p>{selectedViatico.correlativo}</p>
          </div>

          <div>
            <Label>Fecha</Label>
            <p>
              {handleDate(selectedViatico.fechaInicio)} -{" "}
              {handleDate(selectedViatico.fechaFin)}
            </p>
          </div>

          <div>
            <Label>Destino</Label>
            <p>{selectedViatico.destino}</p>
          </div>

          <div>
            <Label>Justificación</Label>
            <p>{selectedViatico.justificacion}</p>
          </div>

          <div>
            <Label>Estado</Label>
            <p>{selectedViatico.estado_general}</p>
          </div>
        </Card>
      )}
      <div className="space-y-2 mb-6">
        <Label className="text-xl">Instalacion deportiva</Label>

        <Select
          value={selectedFacility?.id ?? ""}
          onValueChange={(value) => {
            const facility = filteredFacilities.find((v) => v.id === value);

            setSelectedFacility(facility ?? null);
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Seleccionar instalacion" />
          </SelectTrigger>

          <SelectContent>
            {filteredFacilities.map((v) => (
              <SelectItem key={v.id} value={v.id}>
                {v.nombre_instalacion}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <TravelSectionCard
          title="Actividades"
          onAdd={() => {
            setEditingActivity(null);
            form.reset({
              id: "",
              area_id: "",
              descripcion: "",
              estado: "",
              fecha_fin: "",
            });
            setOpen(true);
          }}
          addLabel="Agregar Actividad"
          canEdit={canEdit}
        >
          {activities.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sin actividades programadas.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {activities.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-3 p-3 rounded-lg border"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100">
                    <User className="h-4 w-4 text-red-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">
                      {c.area_id} {c.estado}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {handleDate(c.fecha_fin)}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                      <Phone className="h-3 w-3" />
                      {c.id}
                    </div>
                  </div>
                  {(canEdit || canDelete) && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="shrink-0 text-muted-foreground hover:text-destructive h-7 w-7"
                      onClick={() => handleEdit(c)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="shrink-0 text-muted-foreground hover:text-destructive h-7 w-7"
                      onClick={() => setDeleteTarget(c)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </TravelSectionCard>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent aria-describedby={undefined} className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Agregar actividad</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSave)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ID</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="area_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Area</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="descripcion"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Descripcion</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="estado"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="fecha_fin"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fecha fin</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit">Guardar</Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        {/* <Dialog
          open={!!deleteTarget}
          onOpenChange={() => setDeleteTarget(null)}
        >
          <DialogContent aria-describedby={undefined} className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Confirmar eliminación</DialogTitle>
            </DialogHeader>

            <p className="text-sm text-muted-foreground">
              ¿Seguro que deseas eliminar el contacto de emergencia{" "}
              <span className="font-semibold">
                {deleteTarget?.nombres} {deleteTarget?.apellidos}
              </span>
              ?
            </p>

            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancelar
              </Button>

              <Button variant="destructive" onClick={confirmDelete}>
                Eliminar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog> */}
        <div />
      </div>
      <LoaderModal open={isLoadingFacilities || isLoadingViaticos} />
    </>
  );
};

export default NewReportCard;
