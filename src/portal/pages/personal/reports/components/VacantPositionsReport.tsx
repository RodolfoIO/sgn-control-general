import { useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  Building2,
  CircleAlert,
  Search,
  Trash2,
  UsersRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useAllJobPositionsQuery,
  useDeactivateJobPositionMutation,
} from "@/queries/personal/useJobPositionQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import type { ColaboradorPlazaDetalle } from "@/interfaces/personal/jobPositionEmpoyee";
import { toast } from "sonner";

const ALL = "all";

const normalize = (value: string | null | undefined) =>
  value
    ?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase() ?? "";

type VacantPositionsReportProps = {
  canDelete: boolean;
};

export const VacantPositionsReport = ({
  canDelete,
}: VacantPositionsReportProps) => {
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState(ALL);
  const [facilityId, setFacilityId] = useState(ALL);
  const [positionToDeactivate, setPositionToDeactivate] =
    useState<ColaboradorPlazaDetalle | null>(null);

  const {
    data: positions = [],
    isLoading: isLoadingPositions,
    isError: isPositionsError,
  } = useAllJobPositionsQuery();
  const {
    data: facilities = [],
    isLoading: isLoadingFacilities,
    isError: isFacilitiesError,
  } = useFacilitiesQuery();
  const deactivateJobPositionMutation = useDeactivateJobPositionMutation();

  const uniqueFacilities = useMemo(
    () => [...new Map(facilities.map((facility) => [facility.id, facility])).values()],
    [facilities],
  );

  const facilityById = useMemo(
    () =>
      new Map(uniqueFacilities.map((facility) => [facility.id, facility])),
    [uniqueFacilities],
  );

  const regions = useMemo(
    () =>
      [
        ...new Set(
          uniqueFacilities
            .map((facility) => facility.region)
            .filter(Boolean),
        ),
      ]
        .sort((a, b) => a.localeCompare(b)),
    [uniqueFacilities],
  );

  const availableFacilities = useMemo(
    () =>
      uniqueFacilities.filter(
        (facility) => region === ALL || facility.region === region,
      ),
    [region, uniqueFacilities],
  );

  const vacancies = useMemo(
    () => positions.filter((position) => !position.nombres?.trim()),
    [positions],
  );

  const filteredVacancies = useMemo(() => {
    const term = normalize(search.trim());

    return vacancies.filter((position) => {
      const facility = facilityById.get(position.instalacion_id);
      const matchesRegion = region === ALL || facility?.region === region;
      const matchesFacility =
        facilityId === ALL || position.instalacion_id === facilityId;
      const matchesSearch =
        !term ||
        normalize(position.puesto).includes(term) ||
        normalize(position.instalacion).includes(term) ||
        normalize(facility?.departamento).includes(term) ||
        normalize(facility?.municipio).includes(term);

      return matchesRegion && matchesFacility && matchesSearch;
    });
  }, [facilityById, facilityId, region, search, vacancies]);

  const facilitiesWithVacancies = new Set(
    vacancies.map((position) => position.instalacion_id),
  ).size;
  const occupancy = positions.length
    ? Math.round(((positions.length - vacancies.length) / positions.length) * 100)
    : 0;
  const isLoading = isLoadingPositions || isLoadingFacilities;
  const isError = isPositionsError || isFacilitiesError;

  const handleRegionChange = (value: string) => {
    setRegion(value);
    setFacilityId(ALL);
  };

  const handleDeactivate = async () => {
    if (!canDelete || !positionToDeactivate) return;

    try {
      await deactivateJobPositionMutation.mutateAsync(positionToDeactivate.id);
      toast.success("La plaza fue desactivada correctamente.");
      setPositionToDeactivate(null);
    } catch {
      toast.error("No fue posible desactivar la plaza.");
    }
  };

  if (isError) {
    return (
      <div className="container mx-auto px-4 py-10">
        <Card className="border-destructive/40">
          <CardContent className="flex items-center gap-3 text-destructive">
            <CircleAlert className="size-5 shrink-0" />
            <p>No fue posible cargar el reporte de plazas. Intente nuevamente.</p>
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
            Reporte de plazas vacantes
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Plazas sin colaborador asignado en las instalaciones deportivas.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            icon={BriefcaseBusiness}
            label="Plazas vacantes"
            value={vacancies.length}
            loading={isLoading}
          />
          <SummaryCard
            icon={Building2}
            label="Instalaciones con vacantes"
            value={facilitiesWithVacancies}
            loading={isLoading}
          />
          <SummaryCard
            icon={UsersRound}
            label="Total de plazas"
            value={positions.length}
            loading={isLoading}
          />
          <SummaryCard
            icon={UsersRound}
            label="Ocupación general"
            value={`${occupancy}%`}
            loading={isLoading}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Detalle de vacantes</CardTitle>
            <CardDescription>
              Filtre el listado por región, instalación o nombre del puesto.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_220px_280px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Buscar vacantes"
                  className="pl-9"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar puesto o instalación..."
                  value={search}
                />
              </div>
              <Select value={region} onValueChange={handleRegionChange}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todas las regiones" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Todas las regiones</SelectItem>
                  {regions.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={facilityId} onValueChange={setFacilityId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todas las instalaciones" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Todas las instalaciones</SelectItem>
                  {availableFacilities.map((facility) => (
                    <SelectItem key={facility.id} value={facility.id}>
                      {facility.nombre_instalacion}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <ReportSkeleton />
            ) : filteredVacancies.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-190 text-sm">
                  <thead className="bg-muted/70 text-left">
                    <tr>
                      <th className="px-4 py-3 font-medium">Puesto</th>
                      <th className="px-4 py-3 font-medium">Instalación</th>
                      <th className="px-4 py-3 font-medium">Región</th>
                      <th className="px-4 py-3 font-medium">Ubicación</th>
                      <th className="px-4 py-3 font-medium">Estado</th>
                      {canDelete && (
                        <th className="px-4 py-3 text-right font-medium">
                          Acciones
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVacancies.map((position) => {
                      const facility = facilityById.get(position.instalacion_id);

                      return (
                        <tr
                          className="border-t transition-colors hover:bg-muted/40"
                          key={position.id}
                        >
                          <td className="px-4 py-3 font-medium">
                            {position.puesto}
                          </td>
                          <td className="px-4 py-3">{position.instalacion}</td>
                          <td className="px-4 py-3">
                            {facility?.region || "Sin región"}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {[facility?.municipio, facility?.departamento]
                              .filter(Boolean)
                              .join(", ") || "Sin información"}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              className="border-amber-300 bg-amber-50 text-amber-700"
                              variant="outline"
                            >
                              Vacante
                            </Badge>
                          </td>
                          {canDelete && (
                            <td className="px-4 py-3 text-right">
                              <Button
                                aria-label={`Desactivar plaza ${position.puesto}`}
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => setPositionToDeactivate(position)}
                                size="icon"
                                type="button"
                                variant="ghost"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed py-12 text-center">
                <BriefcaseBusiness className="mx-auto mb-3 size-9 text-muted-foreground/60" />
                <p className="font-medium">No se encontraron plazas vacantes</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ajuste los filtros para consultar otras instalaciones.
                </p>
              </div>
            )}

            {!isLoading && (
              <p className="text-sm text-muted-foreground">
                Mostrando {filteredVacancies.length} de {vacancies.length} plazas
                vacantes.
              </p>
            )}
          </CardContent>
        </Card>

        <Dialog
          open={Boolean(positionToDeactivate)}
          onOpenChange={(open) => !open && setPositionToDeactivate(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Desactivar plaza vacante</DialogTitle>
              <DialogDescription>
                La plaza de {positionToDeactivate?.puesto} en{" "}
                {positionToDeactivate?.instalacion} dejará de aparecer en el
                reporte y en los selectores de plazas. Esta acción no elimina
                su historial.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                disabled={deactivateJobPositionMutation.isPending}
                onClick={() => setPositionToDeactivate(null)}
                variant="outline"
              >
                Cancelar
              </Button>
              <Button
                disabled={deactivateJobPositionMutation.isPending}
                onClick={handleDeactivate}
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
    </main>
  );
};

type SummaryCardProps = {
  icon: typeof BriefcaseBusiness;
  label: string;
  value: number | string;
  loading: boolean;
};

const SummaryCard = ({ icon: Icon, label, value, loading }: SummaryCardProps) => (
  <Card className="gap-3 py-5">
    <CardContent className="flex items-center justify-between">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        {loading ? (
          <Skeleton className="mt-2 h-8 w-16" />
        ) : (
          <p className="mt-1 text-2xl font-semibold">{value}</p>
        )}
      </div>
      <div className="rounded-lg bg-primary/10 p-3 text-primary">
        <Icon className="size-5" />
      </div>
    </CardContent>
  </Card>
);

const ReportSkeleton = () => (
  <div className="space-y-2 rounded-lg border p-4">
    <Skeleton className="h-10 w-full" />
    <Skeleton className="h-12 w-full" />
    <Skeleton className="h-12 w-full" />
    <Skeleton className="h-12 w-full" />
  </div>
);
