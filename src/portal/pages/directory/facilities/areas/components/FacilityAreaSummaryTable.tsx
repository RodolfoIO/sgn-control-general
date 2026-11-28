import { useMemo, useState } from "react";
import {
  Building2,
  CircleAlert,
  Search,
  SearchX,
  Table2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  buildFacilityAreaSummary,
  type FacilityAreaInstallationStatusFilter,
  type FacilityAreaPresenceFilter,
} from "@/features/facilityAreas/helpers";
import type {
  AreaInstallationOption,
  FacilityAreaSummarySource,
} from "@/interfaces/facilityAreas.interface";
import { cn } from "@/lib/utils";

interface FacilityAreaSummaryTableProps {
  installations: AreaInstallationOption[];
  areas: FacilityAreaSummarySource[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  selectedInstallationId: string;
  onSelectInstallation: (installationId: string) => void;
}

const formatNumber = (value: number) =>
  new Intl.NumberFormat("es-GT", { maximumFractionDigits: 0 }).format(value);

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

export const FacilityAreaSummaryTable = ({
  installations,
  areas,
  isLoading,
  isError,
  error,
  selectedInstallationId,
  onSelectInstallation,
}: FacilityAreaSummaryTableProps) => {
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("all");
  const [installationStatus, setInstallationStatus] =
    useState<FacilityAreaInstallationStatusFilter>("all");
  const [areaPresence, setAreaPresence] =
    useState<FacilityAreaPresenceFilter>("all");

  const regions = useMemo(
    () =>
      [...new Set(installations.map((installation) => installation.region?.trim() || "Sin región"))]
        .sort((left, right) => {
          if (left === "Sin región") return 1;
          if (right === "Sin región") return -1;
          return left.localeCompare(right, "es", { sensitivity: "base" });
        }),
    [installations],
  );

  const groups = useMemo(
    () =>
      buildFacilityAreaSummary(installations, areas, {
        search,
        region,
        installationStatus,
        areaPresence,
      }),
    [areaPresence, areas, installationStatus, installations, region, search],
  );

  const visibleInstallations = groups.reduce(
    (total, group) => total + group.filas.length,
    0,
  );
  const hasFilters =
    search.trim().length > 0 ||
    region !== "all" ||
    installationStatus !== "all" ||
    areaPresence !== "all";

  const clearFilters = () => {
    setSearch("");
    setRegion("all");
    setInstallationStatus("all");
    setAreaPresence("all");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Table2 className="size-5" />
          Resumen de áreas por región
        </CardTitle>
        <CardDescription>
          Consulte la cobertura de áreas de cada instalación. Seleccione una fila
          para gestionar sus áreas.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_220px_220px_250px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar instalación"
              className="pl-9"
              aria-label="Buscar instalación"
            />
          </div>
          <Select value={region} onValueChange={setRegion}>
            <SelectTrigger className="w-full" aria-label="Filtrar por región">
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
          <Select
            value={installationStatus}
            onValueChange={(value) =>
              setInstallationStatus(value as FacilityAreaInstallationStatusFilter)
            }
          >
            <SelectTrigger
              className="w-full"
              aria-label="Filtrar por estado de instalación"
            >
              <SelectValue placeholder="Estado de instalación" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las instalaciones</SelectItem>
              <SelectItem value="active">Instalaciones activas</SelectItem>
              <SelectItem value="inactive">Instalaciones inactivas</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={areaPresence}
            onValueChange={(value) =>
              setAreaPresence(value as FacilityAreaPresenceFilter)
            }
          >
            <SelectTrigger className="w-full" aria-label="Filtrar por áreas">
              <SelectValue placeholder="Presencia de áreas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Cualquier área</SelectItem>
              <SelectItem value="with-active">Con áreas activas</SelectItem>
              <SelectItem value="without-active">Sin áreas activas</SelectItem>
              <SelectItem value="with-inactive">Con áreas inactivas</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <p aria-live="polite">
            {visibleInstallations} de {installations.length} instalaciones
          </p>
          {hasFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          )}
        </div>

        {isError ? (
          <div className="flex items-center gap-3 rounded-lg border border-destructive/40 p-5 text-destructive">
            <CircleAlert className="size-5 shrink-0" />
            <div>
              <p>No fue posible cargar el resumen de áreas.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {getErrorMessage(error)}
              </p>
            </div>
          </div>
        ) : isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-lg border border-dashed py-12 text-center">
            <SearchX className="mx-auto mb-3 size-9 text-muted-foreground/60" />
            <p className="font-medium">No se encontraron instalaciones</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Cambie los filtros para consultar otro conjunto de áreas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-500 text-white">
                <tr>
                  <th className="px-4 py-3 font-medium" scope="col">
                    Región / Instalación
                  </th>
                  <th className="px-4 py-3 text-center font-medium" scope="col">
                    Total áreas
                  </th>
                  <th className="px-4 py-3 text-center font-medium" scope="col">
                    Activas
                  </th>
                  <th className="px-4 py-3 text-center font-medium" scope="col">
                    Principales
                  </th>
                  <th className="px-4 py-3 text-center font-medium" scope="col">
                    Subáreas
                  </th>
                  <th className="px-4 py-3 text-center font-medium" scope="col">
                    Tipos de área
                  </th>
                  <th className="px-4 py-3 text-center font-medium" scope="col">
                    Deportes
                  </th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <RegionRows
                    key={group.region}
                    group={group}
                    selectedInstallationId={selectedInstallationId}
                    onSelectInstallation={onSelectInstallation}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const RegionRows = ({
  group,
  selectedInstallationId,
  onSelectInstallation,
}: {
  group: ReturnType<typeof buildFacilityAreaSummary>[number];
  selectedInstallationId: string;
  onSelectInstallation: (installationId: string) => void;
}) => (
  <>
    <tr className="border-y bg-muted/70">
      <th className="px-4 py-3 text-left" scope="rowgroup">
        <span className="font-semibold">{group.region}</span>
        <span className="ml-2 text-xs font-normal text-muted-foreground">
          {formatNumber(group.instalaciones)} instalación(es)
        </span>
      </th>
      <MetricCell value={group.total_areas} />
      <MetricCell value={group.areas_activas} />
      <MetricCell value={group.areas_principales} />
      <MetricCell value={group.subareas} />
      <MetricCell value={group.tipos_area_distintos} />
      <MetricCell value={group.deportes_distintos} />
    </tr>
    {group.filas.map((row) => {
      const selected = selectedInstallationId === row.instalacion_id;

      return (
        <tr
          key={row.instalacion_id}
          className={cn(
            "cursor-pointer border-b last:border-b-0 hover:bg-slate-50",
            selected && "bg-primary/5",
          )}
          onClick={() => onSelectInstallation(row.instalacion_id)}
        >
          <td className="px-4 py-3">
            <button
              type="button"
              className="flex w-full items-center gap-2 text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              aria-pressed={selected}
              title={`Gestionar áreas de ${row.instalacion_nombre}`}
              onClick={(event) => {
                event.stopPropagation();
                onSelectInstallation(row.instalacion_id);
              }}
            >
              <Building2 className="size-4 shrink-0 text-muted-foreground" />
              <span>{row.instalacion_nombre}</span>
              {!row.instalacion_es_activo && (
                <Badge variant="outline" className="shrink-0">
                  Inactiva
                </Badge>
              )}
              {selected && (
                <Badge variant="secondary" className="shrink-0">
                  Seleccionada
                </Badge>
              )}
            </button>
          </td>
          <MetricCell value={row.total_areas} />
          <MetricCell value={row.areas_activas} />
          <MetricCell value={row.areas_principales} />
          <MetricCell value={row.subareas} />
          <MetricCell value={row.tipos_area_distintos} />
          <MetricCell value={row.deportes_distintos} />
        </tr>
      );
    })}
  </>
);

const MetricCell = ({ value }: { value: number }) => (
  <td className="px-4 py-3 text-center tabular-nums">{formatNumber(value)}</td>
);
