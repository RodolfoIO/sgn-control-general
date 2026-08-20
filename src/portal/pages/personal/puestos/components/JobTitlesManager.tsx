import { useMemo, useState, type FormEvent } from "react";
import {
  BriefcaseBusiness,
  CircleAlert,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import type { JobTitle } from "@/interfaces/personal/jobTitle.interface";
import {
  useAllJobTitlesQuery,
  useCreateJobTitleMutation,
  useDeactivateJobTitleMutation,
} from "@/queries/personal/useJobTitleQuery";

type JobTitlesManagerProps = {
  canEdit: boolean;
  canDelete: boolean;
};

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export const JobTitlesManager = ({
  canEdit,
  canDelete,
}: JobTitlesManagerProps) => {
  const [name, setName] = useState("");
  const [isAdministrative, setIsAdministrative] = useState(true);
  const [search, setSearch] = useState("");
  const [jobTitleToDeactivate, setJobTitleToDeactivate] =
    useState<JobTitle | null>(null);

  const { data: jobTitles = [], isLoading, isError } = useAllJobTitlesQuery();
  const createMutation = useCreateJobTitleMutation();
  const deactivateMutation = useDeactivateJobTitleMutation();

  const filteredJobTitles = useMemo(() => {
    const term = normalize(search);
    if (!term) return jobTitles;

    return jobTitles.filter((jobTitle) =>
      normalize(jobTitle.nombre).includes(term),
    );
  }, [jobTitles, search]);

  const activeCount = jobTitles.filter((jobTitle) => jobTitle.es_activo).length;
  const inactiveCount = jobTitles.length - activeCount;

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canEdit) return;

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      toast.error("Ingrese un nombre de puesto válido.");
      return;
    }

    const alreadyExists = jobTitles.some(
      (jobTitle) =>
        jobTitle.es_activo && normalize(jobTitle.nombre) === normalize(trimmedName),
    );

    if (alreadyExists) {
      toast.error("Ya existe un puesto activo con ese nombre.");
      return;
    }

    try {
      await createMutation.mutateAsync({
        nombre: trimmedName,
        es_administrativo: isAdministrative,
      });
      setName("");
      setIsAdministrative(true);
      toast.success("El puesto fue creado correctamente.");
    } catch {
      toast.error("No fue posible crear el puesto.");
    }
  };

  const handleDeactivate = async () => {
    if (!canDelete || !jobTitleToDeactivate) return;

    try {
      await deactivateMutation.mutateAsync(jobTitleToDeactivate.id);
      setJobTitleToDeactivate(null);
      toast.success("El puesto fue desactivado correctamente.");
    } catch {
      toast.error("No fue posible desactivar el puesto.");
    }
  };

  if (isError) {
    return (
      <div className="container mx-auto px-4 py-10">
        <Card className="border-destructive/40">
          <CardContent className="flex items-center gap-3 text-destructive">
            <CircleAlert className="size-5 shrink-0" />
            <p>No fue posible cargar los puestos. Intente nuevamente.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <main className="min-h-screen">
      <div className="container mx-auto space-y-6 px-4 py-10">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Gestión de puestos
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cree puestos y desactive los que ya no deben utilizarse en nuevas
            plazas.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryCard label="Puestos activos" value={activeCount} />
          <SummaryCard label="Puestos inactivos" value={inactiveCount} />
          <SummaryCard label="Total registrados" value={jobTitles.length} />
        </div>

        {canEdit && (
          <Card>
            <CardHeader>
              <CardTitle>Agregar puesto</CardTitle>
              <CardDescription>
                El nuevo puesto quedará disponible inmediatamente al crear
                plazas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-5 md:grid-cols-[minmax(240px,1fr)_240px_auto] md:items-end"
                onSubmit={handleCreate}
              >
                <div className="space-y-2">
                  <Label htmlFor="job-title-name">Nombre del puesto</Label>
                  <Input
                    id="job-title-name"
                    maxLength={120}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ej. Coordinador deportivo"
                    value={name}
                  />
                </div>
                <div className="flex h-9 items-center justify-between rounded-md border px-3">
                  <Label htmlFor="job-title-administrative">
                    Puesto administrativo
                  </Label>
                  <Switch
                    checked={isAdministrative}
                    id="job-title-administrative"
                    onCheckedChange={setIsAdministrative}
                  />
                </div>
                <Button
                  disabled={createMutation.isPending || name.trim().length < 2}
                  type="submit"
                >
                  <Plus className="size-4" />
                  {createMutation.isPending ? "Agregando..." : "Agregar"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Puestos registrados</CardTitle>
            <CardDescription>
              Los puestos inactivos se conservan para mantener el historial.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="relative max-w-lg">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Buscar puestos"
                className="pl-9"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar puesto..."
                value={search}
              />
            </div>

            {isLoading ? (
              <div className="space-y-2 rounded-lg border p-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : filteredJobTitles.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-150 text-sm">
                  <thead className="bg-muted/70 text-left">
                    <tr>
                      <th className="px-4 py-3 font-medium">Puesto</th>
                      <th className="px-4 py-3 font-medium">Tipo</th>
                      <th className="px-4 py-3 font-medium">Estado</th>
                      {canDelete && (
                        <th className="px-4 py-3 text-right font-medium">
                          Acciones
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredJobTitles.map((jobTitle) => (
                      <tr
                        className="border-t transition-colors hover:bg-muted/40"
                        key={jobTitle.id}
                      >
                        <td className="px-4 py-3 font-medium">
                          {jobTitle.nombre}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {jobTitle.es_administrativo
                            ? "Administrativo"
                            : "Operativo"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className={
                              jobTitle.es_activo
                                ? "border-green-300 bg-green-50 text-green-700"
                                : "border-slate-300 bg-slate-50 text-slate-600"
                            }
                            variant="outline"
                          >
                            {jobTitle.es_activo ? "Activo" : "Inactivo"}
                          </Badge>
                        </td>
                        {canDelete && (
                          <td className="px-4 py-3 text-right">
                            {jobTitle.es_activo && (
                              <Button
                                aria-label={`Desactivar puesto ${jobTitle.nombre}`}
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => setJobTitleToDeactivate(jobTitle)}
                                size="icon"
                                type="button"
                                variant="ghost"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed py-12 text-center">
                <BriefcaseBusiness className="mx-auto mb-3 size-9 text-muted-foreground/60" />
                <p className="font-medium">No se encontraron puestos</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Cambie el término de búsqueda o agregue un puesto nuevo.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog
          open={Boolean(jobTitleToDeactivate)}
          onOpenChange={(open) => !open && setJobTitleToDeactivate(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Desactivar puesto</DialogTitle>
              <DialogDescription>
                El puesto “{jobTitleToDeactivate?.nombre}” dejará de aparecer
                al crear plazas nuevas. Las plazas y asignaciones existentes no
                serán eliminadas.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                disabled={deactivateMutation.isPending}
                onClick={() => setJobTitleToDeactivate(null)}
                variant="outline"
              >
                Cancelar
              </Button>
              <Button
                disabled={deactivateMutation.isPending}
                onClick={handleDeactivate}
                variant="destructive"
              >
                {deactivateMutation.isPending
                  ? "Desactivando..."
                  : "Desactivar puesto"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
};

const SummaryCard = ({ label, value }: { label: string; value: number }) => (
  <Card className="gap-3 py-5">
    <CardContent className="flex items-center justify-between">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
      </div>
      <div className="rounded-lg bg-primary/10 p-3 text-primary">
        <BriefcaseBusiness className="size-5" />
      </div>
    </CardContent>
  </Card>
);
