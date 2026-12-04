import { useMemo, useState } from "react";
import {
  CircleAlert,
  Library,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Wrench,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { formatDateTime } from "@/features/functionalMaintenance/helpers";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type {
  MaintenanceCatalogs,
  MaintenanceWork,
} from "@/interfaces/functionalMaintenance.interface";
import { textToCompare } from "@/lib/handleString";
import {
  useChangeMaintenanceWorkStatusMutation,
  useMaintenanceCatalogsQuery,
} from "@/queries/useFunctionalMaintenanceQuery";
import { useAuthStore } from "@/store/auth.store";
import { MaintenanceWorkFormDialog } from "../components/MaintenanceWorkFormDialog";

const EMPTY_CATALOGS: MaintenanceCatalogs = {
  instalaciones: [],
  trabajos: [],
  categorias: [],
  subcategorias: [],
  tipos_elemento: [],
};

const ALL = "all";

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

const MetricCard = ({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Library;
}) => (
  <Card>
    <CardContent className="flex items-center justify-between gap-3 p-5">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
      </div>
      <Icon className="size-6 text-muted-foreground" />
    </CardContent>
  </Card>
);

export const FunctionalMaintenanceCatalogPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canEdit, canDelete } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.functionalMaintenanceCatalog,
    user,
  );

  const catalogsQuery = useMaintenanceCatalogsQuery();
  const changeStatusMutation = useChangeMaintenanceWorkStatusMutation();
  const catalogs = catalogsQuery.data ?? EMPTY_CATALOGS;

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [categoryFilter, setCategoryFilter] = useState(ALL);
  const [subcategoryFilter, setSubcategoryFilter] = useState(ALL);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceWork | null>(null);
  const [statusTarget, setStatusTarget] = useState<MaintenanceWork | null>(null);

  const subcategoryOptions = useMemo(
    () =>
      catalogs.subcategorias.filter(
        (subcategory) =>
          categoryFilter === ALL || subcategory.categoria_id === categoryFilter,
      ),
    [catalogs.subcategorias, categoryFilter],
  );

  const visibleWorks = useMemo(() => {
    const term = textToCompare(search);

    return catalogs.trabajos
      .filter((work) => {
        if (status === "active" && !work.es_activo) return false;
        if (status === "inactive" && work.es_activo) return false;
        if (categoryFilter !== ALL && work.categoria_id !== categoryFilter) {
          return false;
        }
        if (
          subcategoryFilter !== ALL &&
          work.subcategoria_id !== subcategoryFilter
        ) {
          return false;
        }
        if (!term) return true;

        return textToCompare(
          [
            work.nombre,
            work.descripcion ?? "",
            work.tipo_elemento,
            work.categoria,
            work.subcategoria,
          ].join(" "),
        ).includes(term);
      })
      .sort((left, right) =>
        left.nombre.localeCompare(right.nombre, "es", { sensitivity: "base" }),
      );
  }, [
    catalogs.trabajos,
    categoryFilter,
    search,
    status,
    subcategoryFilter,
  ]);

  const activeCount = catalogs.trabajos.filter((work) => work.es_activo).length;
  const inactiveCount = catalogs.trabajos.length - activeCount;

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (work: MaintenanceWork) => {
    setEditing(work);
    setDialogOpen(true);
  };

  const confirmStatusChange = async () => {
    if (!statusTarget) return;

    try {
      await changeStatusMutation.mutateAsync({
        id: statusTarget.id,
        active: !statusTarget.es_activo,
      });
      toast.success(
        statusTarget.es_activo
          ? "El trabajo fue desactivado."
          : "El trabajo fue reactivado.",
      );
      setStatusTarget(null);
    } catch (error) {
      toast.error("No fue posible cambiar el estado del trabajo.", {
        description: getErrorMessage(error),
      });
    }
  };

  if (catalogsQuery.isError) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="flex items-center gap-3 py-10 text-destructive">
          <CircleAlert className="size-5 shrink-0" />
          <div>
            <p>No fue posible cargar el catálogo de trabajos.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Verifique su permiso y vuelva a intentarlo.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <main className="w-full min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Mantenimiento
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Library className="size-5" />
            Catálogo de trabajos de mantenimiento funcional
          </h1>
          <p className="mt-2 max-w-4xl text-sm text-muted-foreground">
            Defina los trabajos reutilizables y el tipo de elemento al que
            aplican. Los trabajos inactivos dejan de estar disponibles para
            nuevas programaciones, pero conservan su historial.
          </p>
        </div>
        {canEdit && (
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Nuevo trabajo
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard label="Trabajos" value={catalogs.trabajos.length} icon={Library} />
        <MetricCard label="Activos" value={activeCount} icon={Wrench} />
        <MetricCard label="Inactivos" value={inactiveCount} icon={CircleAlert} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <SlidersHorizontal className="size-4" />
            Búsqueda y filtros
          </CardTitle>
          <CardDescription>
            {visibleWorks.length} trabajo{visibleWorks.length === 1 ? "" : "s"} visible
            {visibleWorks.length === 1 ? "" : "s"}.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, descripción o tipo de elemento"
              className="pl-9"
            />
          </div>

          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos los estados</SelectItem>
              <SelectItem value="active">Solo activos</SelectItem>
              <SelectItem value="inactive">Solo inactivos</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={categoryFilter}
            onValueChange={(value) => {
              setCategoryFilter(value);
              setSubcategoryFilter(ALL);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Categoría" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas las categorías</SelectItem>
              {catalogs.categorias.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={subcategoryFilter}
            onValueChange={setSubcategoryFilter}
            disabled={subcategoryOptions.length === 0}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Subcategoría" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas las subcategorías</SelectItem>
              {subcategoryOptions.map((subcategory) => (
                <SelectItem key={subcategory.id} value={subcategory.id}>
                  {subcategory.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="md:col-span-2 xl:col-span-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearch("");
                setStatus(ALL);
                setCategoryFilter(ALL);
                setSubcategoryFilter(ALL);
              }}
            >
              Limpiar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {catalogsQuery.isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Trabajo</th>
                <th scope="col" className="px-3 py-2 font-medium">Tipo de elemento</th>
                <th scope="col" className="px-3 py-2 font-medium">Clasificación</th>
                <th scope="col" className="px-3 py-2 font-medium">Estado</th>
                <th scope="col" className="px-3 py-2 font-medium">Actualizado</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleWorks.map((work) => (
                <tr key={work.id} className="border-b last:border-0">
                  <td className="max-w-md px-3 py-2">
                    <p className="font-medium">{work.nombre}</p>
                    {work.descripcion && (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {work.descripcion}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2">{work.tipo_elemento}</td>
                  <td className="px-3 py-2">
                    <p>{work.categoria}</p>
                    <p className="text-xs text-muted-foreground">
                      {work.subcategoria}
                    </p>
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={work.es_activo ? "secondary" : "outline"}>
                      {work.es_activo ? "Activo" : "Inactivo"}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">
                    {formatDateTime(work.actualizado_at ?? work.created_at)}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap justify-end gap-2">
                      {canEdit && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(work)}
                        >
                          <Pencil className="mr-2 size-4" />
                          Editar
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          type="button"
                          size="sm"
                          variant={work.es_activo ? "destructive" : "outline"}
                          onClick={() => setStatusTarget(work)}
                        >
                          {work.es_activo ? "Desactivar" : "Reactivar"}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleWorks.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No hay trabajos de mantenimiento que coincidan con los filtros.
            </p>
          )}
        </div>
      )}

      <MaintenanceWorkFormDialog
        open={dialogOpen}
        trabajo={editing}
        catalogs={catalogs}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
      />

      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {statusTarget?.es_activo ? "Desactivar trabajo" : "Reactivar trabajo"}
            </DialogTitle>
            <DialogDescription>
              {statusTarget?.es_activo
                ? "El trabajo dejará de estar disponible para nuevas programaciones. Las actividades existentes conservan su historial."
                : "El trabajo volverá a estar disponible para programar nuevas actividades."}
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-md border bg-muted/40 p-3 text-sm font-medium">
            {statusTarget?.nombre}
          </p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setStatusTarget(null)}
              disabled={changeStatusMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant={statusTarget?.es_activo ? "destructive" : "default"}
              onClick={confirmStatusChange}
              disabled={changeStatusMutation.isPending}
            >
              {statusTarget?.es_activo ? "Desactivar" : "Reactivar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
};

export default FunctionalMaintenanceCatalogPage;
