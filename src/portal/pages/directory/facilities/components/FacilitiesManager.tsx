import { useMemo, useState, type ReactNode } from "react";
import {
  Building2,
  CheckCircle2,
  CircleAlert,
  MapPin,
  Pencil,
  Power,
  PowerOff,
  Plus,
  SearchX,
} from "lucide-react";
import { toast } from "sonner";

import { SearchInput } from "@/components/SearchInput";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { FacilityManagementRecord } from "@/interfaces/facilities.interface";
import { textToCompare } from "@/lib/handleString";
import {
  useChangeFacilityStatusMutation,
  useFacilitiesManagementQuery,
  useFacilityCatalogsQuery,
} from "@/queries/useFacilitiesQuery";
import { FacilityFormDialog } from "./FacilityFormDialog";

interface FacilitiesManagerProps {
  canEdit: boolean;
  canDelete: boolean;
}

const formatDateTime = (value: string | null) => {
  if (!value) return "Sin actualizaciones";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-GT", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

const locationLabel = (facility: FacilityManagementRecord) => {
  const location = [facility.direccion, facility.municipio, facility.departamento]
    .filter(Boolean)
    .join(", ");
  return location || "Sin dirección registrada";
};

export const FacilitiesManager = ({
  canEdit,
  canDelete,
}: FacilitiesManagerProps) => {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [region, setRegion] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingFacility, setEditingFacility] =
    useState<FacilityManagementRecord | null>(null);
  const [statusTarget, setStatusTarget] =
    useState<FacilityManagementRecord | null>(null);

  const facilitiesQuery = useFacilitiesManagementQuery();
  const catalogsQuery = useFacilityCatalogsQuery();
  const statusMutation = useChangeFacilityStatusMutation();

  const facilities = useMemo(() => facilitiesQuery.data ?? [], [facilitiesQuery.data]);
  const catalogs = useMemo(
    () => catalogsQuery.data ?? { regiones: [], tipos_instalacion: [] },
    [catalogsQuery.data],
  );

  const regions = useMemo(
    () =>
      [...new Set(facilities.map((facility) => facility.region).filter(Boolean))]
        .map(String)
        .sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" })),
    [facilities],
  );

  const filteredFacilities = useMemo(() => {
    const terms = textToCompare(search).split(/\s+/).filter(Boolean);

    return facilities.filter((facility) => {
      if (status === "active" && !facility.es_activo) return false;
      if (status === "inactive" && facility.es_activo) return false;
      if (region !== "all" && (facility.region ?? "") !== region) return false;
      if (terms.length === 0) return true;

      const values = [
        facility.nombre_instalacion,
        facility.direccion,
        facility.municipio,
        facility.departamento,
        facility.region,
        facility.tipo_instalacion,
        facility.administrador,
        facility.encargado,
      ].map(textToCompare);

      return terms.every((term) => values.some((value) => value.includes(term)));
    });
  }, [facilities, region, search, status]);

  const activeCount = facilities.filter((facility) => facility.es_activo).length;
  const inactiveCount = facilities.length - activeCount;

  const openCreate = () => {
    setEditingFacility(null);
    setFormOpen(true);
  };

  const openEdit = (facility: FacilityManagementRecord) => {
    setEditingFacility(facility);
    setFormOpen(true);
  };

  const confirmStatusChange = async () => {
    if (!statusTarget) return;

    try {
      await statusMutation.mutateAsync({
        id: statusTarget.id,
        active: !statusTarget.es_activo,
      });
      toast.success(
        statusTarget.es_activo
          ? "La instalación fue desactivada correctamente."
          : "La instalación fue reactivada correctamente.",
      );
      setStatusTarget(null);
    } catch (error) {
      toast.error("No fue posible cambiar el estado de la instalación.", {
        description: getErrorMessage(error),
      });
    }
  };

  if (facilitiesQuery.isError || catalogsQuery.isError) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="flex items-center gap-3 py-10 text-destructive">
          <CircleAlert className="size-5 shrink-0" />
          <div>
            <p>No fue posible cargar la gestión de instalaciones.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Verifique su permiso y vuelva a intentarlo.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <main className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Gestión de instalaciones
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Administre la ficha, ubicación y vigencia de las instalaciones
            deportivas.
          </p>
        </div>
        {canEdit && (
          <Button onClick={openCreate} disabled={catalogsQuery.isLoading}>
            <Plus className="size-4" />
            Agregar instalación
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Instalaciones activas"
          value={activeCount}
          icon={<CheckCircle2 className="size-5" />}
        />
        <SummaryCard
          label="Instalaciones inactivas"
          value={inactiveCount}
          icon={<PowerOff className="size-5" />}
        />
        <SummaryCard
          label="Total registrado"
          value={facilities.length}
          icon={<Building2 className="size-5" />}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Directorio administrativo</CardTitle>
          <CardDescription>
            La desactivación conserva el historial y oculta la instalación de
            nuevas operaciones.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_220px]">
            <SearchInput onSearch={setSearch} />
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                <SelectItem value="active">Activas</SelectItem>
                <SelectItem value="inactive">Inactivas</SelectItem>
              </SelectContent>
            </Select>
            <Select value={region} onValueChange={setRegion}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Región" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las regiones</SelectItem>
                {regions.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            <p>
              {filteredFacilities.length} de {facilities.length} registros
            </p>
            {(search || status !== "all" || region !== "all") && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatus("all");
                  setRegion("all");
                }}
              >
                Limpiar filtros
              </Button>
            )}
          </div>

          {facilitiesQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredFacilities.length === 0 ? (
            <div className="rounded-lg border border-dashed py-14 text-center">
              <SearchX className="mx-auto mb-3 size-9 text-muted-foreground/60" />
              <p className="font-medium">No se encontraron instalaciones</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Cambie los filtros o registre una instalación nueva.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[1120px] text-left text-sm">
                <thead className="bg-slate-500 text-white">
                  <tr>
                    <th className="px-4 py-3 font-medium">Instalación</th>
                    <th className="px-4 py-3 font-medium">Región</th>
                    <th className="px-4 py-3 font-medium">Ubicación</th>
                    <th className="px-4 py-3 font-medium">Contacto</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                    <th className="px-4 py-3 font-medium">Última actualización</th>
                    {(canEdit || canDelete) && (
                      <th className="px-4 py-3 text-right font-medium">
                        Acciones
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filteredFacilities.map((facility) => (
                    <tr
                      key={facility.id}
                      className="border-b last:border-b-0 hover:bg-slate-50"
                    >
                      <td className="max-w-[260px] px-4 py-4 align-top">
                        <p className="font-medium">{facility.nombre_instalacion}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {facility.tipo_instalacion ?? "Tipo sin asignar"}
                        </p>
                        {facility.es_sede_regional && (
                          <Badge variant="outline" className="mt-2">
                            Sede regional
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-4 align-top">
                        {facility.region ?? "Sin región"}
                      </td>
                      <td className="max-w-[300px] px-4 py-4 align-top">
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          <span className="wrap-break-word">
                            {locationLabel(facility)}
                          </span>
                        </div>
                      </td>
                      <td className="max-w-[240px] px-4 py-4 align-top">
                        <p>{facility.encargado ?? facility.administrador ?? "Sin encargado"}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {facility.telefono_encargado ??
                            facility.telefono_instalacion ??
                            "Sin teléfono"}
                        </p>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <Badge
                          variant="outline"
                          className={
                            facility.es_activo
                              ? "border-green-300 bg-green-50 text-green-700"
                              : "border-slate-300 bg-slate-50 text-slate-600"
                          }
                        >
                          {facility.es_activo ? "Activa" : "Inactiva"}
                        </Badge>
                      </td>
                      <td className="max-w-[200px] px-4 py-4 align-top text-xs text-muted-foreground">
                        <p>{formatDateTime(facility.actualizado_at)}</p>
                        <p className="mt-1">
                          {facility.actualizado_por_nombre ?? "Sin usuario"}
                        </p>
                      </td>
                      {(canEdit || canDelete) && (
                        <td className="px-4 py-4 align-top">
                          <div className="flex justify-end gap-1">
                            {canEdit && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label={`Editar ${facility.nombre_instalacion}`}
                                title="Editar instalación"
                                onClick={() => openEdit(facility)}
                              >
                                <Pencil className="size-4" />
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className={
                                  facility.es_activo
                                    ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    : "text-green-700 hover:bg-green-50 hover:text-green-800"
                                }
                                aria-label={
                                  facility.es_activo
                                    ? `Desactivar ${facility.nombre_instalacion}`
                                    : `Reactivar ${facility.nombre_instalacion}`
                                }
                                title={
                                  facility.es_activo
                                    ? "Desactivar instalación"
                                    : "Reactivar instalación"
                                }
                                onClick={() => setStatusTarget(facility)}
                              >
                                {facility.es_activo ? (
                                  <PowerOff className="size-4" />
                                ) : (
                                  <Power className="size-4" />
                                )}
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {formOpen && (
        <FacilityFormDialog
          open={formOpen}
          facility={editingFacility}
          catalogs={catalogs}
          onOpenChange={(open) => {
            setFormOpen(open);
            if (!open) setEditingFacility(null);
          }}
        />
      )}

      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => !open && setStatusTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {statusTarget?.es_activo
                ? "Desactivar instalación"
                : "Reactivar instalación"}
            </DialogTitle>
            <DialogDescription>
              {statusTarget?.es_activo
                ? `“${statusTarget.nombre_instalacion}” dejará de aparecer en el directorio y no podrá seleccionarse en nuevas operaciones. Sus registros e historial se conservarán.`
                : `“${statusTarget?.nombre_instalacion}” volverá a estar disponible en el directorio y en los formularios de nuevas operaciones.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={statusMutation.isPending}
              onClick={() => setStatusTarget(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant={statusTarget?.es_activo ? "destructive" : "default"}
              disabled={statusMutation.isPending}
              onClick={confirmStatusChange}
            >
              {statusMutation.isPending
                ? "Guardando..."
                : statusTarget?.es_activo
                  ? "Desactivar instalación"
                  : "Reactivar instalación"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
};

const SummaryCard = ({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: ReactNode;
}) => (
  <Card className="gap-3 py-5">
    <CardContent className="flex items-center justify-between">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
      </div>
      <div className="rounded-lg bg-primary/10 p-3 text-primary">{icon}</div>
    </CardContent>
  </Card>
);
