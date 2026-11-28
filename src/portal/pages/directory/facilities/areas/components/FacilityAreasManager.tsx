import { useMemo, useState } from "react";
import {
  Building2,
  CircleAlert,
  FolderTree,
  Layers3,
  Library,
  Plus,
  Search,
  SlidersHorizontal,
  Table2,
  Tags,
} from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { buildAreaTree, getAncestorIds } from "@/features/facilityAreas/helpers";
import type {
  AreaCatalogs,
  AreaElement,
  FacilityArea,
} from "@/interfaces/facilityAreas.interface";
import { textToCompare } from "@/lib/handleString";
import {
  useAreaCatalogsQuery,
  useChangeAreaElementStatusMutation,
  useChangeFacilityAreaStatusMutation,
  useFacilityAreasQuery,
} from "@/queries/useFacilityAreasQuery";
import { AreaDetailPanel } from "./AreaDetailPanel";
import { AreaElementDialog } from "./AreaElementDialog";
import { AreaFormDialog } from "./AreaFormDialog";
import { AreaTree } from "./AreaTree";
import { AreaTypeCatalogDialog } from "./AreaTypeCatalogDialog";
import { ElementSubcategoryCatalogDialog } from "./ElementSubcategoryCatalogDialog";
import { ElementTypeCatalogDialog } from "./ElementTypeCatalogDialog";

interface FacilityAreasManagerProps {
  canEdit: boolean;
  canDelete: boolean;
}

const EMPTY_CATALOGS: AreaCatalogs = {
  instalaciones: [],
  deportes: [],
  tipos_area: [],
  categorias_elemento: [],
  subcategorias_elemento: [],
  tipos_elemento: [],
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

const formatNumber = (value: number, maximumFractionDigits = 2) =>
  new Intl.NumberFormat("es-GT", { maximumFractionDigits }).format(value);

export const FacilityAreasManager = ({ canEdit, canDelete }: FacilityAreasManagerProps) => {
  const catalogsQuery = useAreaCatalogsQuery();
  const [searchParams] = useSearchParams();
  const catalogs = catalogsQuery.data ?? EMPTY_CATALOGS;
  const [selectedInstallationId, setSelectedInstallationId] = useState(
    () => searchParams.get("instalacion") ?? "",
  );
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sportFilter, setSportFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [subcategoryFilter, setSubcategoryFilter] = useState("all");
  const [includeInactiveElements, setIncludeInactiveElements] = useState(false);
  const [areaDialogOpen, setAreaDialogOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<FacilityArea | null>(null);
  const [initialParentId, setInitialParentId] = useState<string | null>(null);
  const [elementDialogOpen, setElementDialogOpen] = useState(false);
  const [editingElement, setEditingElement] = useState<AreaElement | null>(null);
  const [elementCategoryId, setElementCategoryId] = useState("");
  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);
  const [subcategoryDialogOpen, setSubcategoryDialogOpen] = useState(false);
  const [areaTypeDialogOpen, setAreaTypeDialogOpen] = useState(false);
  const [areaStatusTarget, setAreaStatusTarget] = useState<FacilityArea | null>(null);
  const [elementStatusTarget, setElementStatusTarget] = useState<AreaElement | null>(null);

  const availableInstallationId = catalogs.instalaciones.some(
    (installation) => installation.id === selectedInstallationId,
  )
    ? selectedInstallationId
    : "";
  const effectiveInstallationId = availableInstallationId
    || catalogs.instalaciones.find((installation) => installation.es_activo)?.id
    || catalogs.instalaciones[0]?.id
    || "";
  const areasQuery = useFacilityAreasQuery(effectiveInstallationId);
  const areaStatusMutation = useChangeFacilityAreaStatusMutation();
  const elementStatusMutation = useChangeAreaElementStatusMutation();
  const areas = useMemo(() => areasQuery.data ?? [], [areasQuery.data]);
  const selectedInstallation = catalogs.instalaciones.find(
    (installation) => installation.id === effectiveInstallationId,
  );

  const areaById = useMemo(() => new Map(areas.map((area) => [area.id, area])), [areas]);
  const visibleAreas = useMemo(() => {
    const terms = textToCompare(search).split(/\s+/).filter(Boolean);
    const selectedSubcategories = new Set(
      catalogs.subcategorias_elemento
        .filter(
          (subcategory) =>
            (categoryFilter === "all" || subcategory.categoria_id === categoryFilter) &&
            (subcategoryFilter === "all" || subcategory.id === subcategoryFilter),
        )
        .map((subcategory) => subcategory.id),
    );

    const matches = areas.filter((area) => {
      if (status === "active" && !area.es_activo) return false;
      if (status === "inactive" && area.es_activo) return false;
      if (typeFilter !== "all" && area.tipo_area_id !== typeFilter) return false;
      if (sportFilter !== "all" && !area.deportes.some((sport) => String(sport.id) === sportFilter)) return false;
      if (
        (categoryFilter !== "all" || subcategoryFilter !== "all") &&
        !area.elementos.some((element) => selectedSubcategories.has(element.subcategoria_id))
      ) return false;
      if (terms.length === 0) return true;

      const values = [
        area.nombre,
        area.tipo_area,
        area.notas,
        ...area.deportes.map((sport) => sport.nombre),
        ...area.elementos.flatMap((element) => [
          element.categoria,
          element.subcategoria,
          element.tipo_elemento,
        ]),
      ].map(textToCompare);

      return terms.every((term) => values.some((value) => value.includes(term)));
    });

    const included = new Set(matches.map((area) => area.id));
    matches.forEach((area) => {
      getAncestorIds(areas, area.id).forEach((ancestorId) => included.add(ancestorId));
    });

    return areas.filter((area) => included.has(area.id));
  }, [
    areas,
    categoryFilter,
    catalogs.subcategorias_elemento,
    search,
    sportFilter,
    status,
    subcategoryFilter,
    typeFilter,
  ]);

  const selectedArea = useMemo(() => {
    const current = selectedAreaId ? areaById.get(selectedAreaId) : undefined;
    if (current && visibleAreas.some((area) => area.id === current.id)) return current;
    return visibleAreas.find((area) => !area.area_padre_id) ?? visibleAreas[0] ?? null;
  }, [areaById, selectedAreaId, visibleAreas]);

  const tree = useMemo(() => buildAreaTree(visibleAreas), [visibleAreas]);
  const totals = useMemo(() => areas.reduce((accumulator, area) => ({
    active: accumulator.active + (area.es_activo ? 1 : 0),
    elements: accumulator.elements + area.cantidad_elementos_activos,
    power: accumulator.power + area.potencia_total_watts,
    surface: accumulator.surface + area.superficie_total_m2,
  }), { active: 0, elements: 0, power: 0, surface: 0 }), [areas]);
  const categorySubcategories = catalogs.subcategorias_elemento.filter(
    (subcategory) => categoryFilter === "all" || subcategory.categoria_id === categoryFilter,
  );

  const openCreateRoot = () => {
    setEditingArea(null);
    setInitialParentId(null);
    setAreaDialogOpen(true);
  };

  const openCreateChild = () => {
    if (!selectedArea) return;
    setEditingArea(null);
    setInitialParentId(selectedArea.id);
    setAreaDialogOpen(true);
  };

  const openEditArea = () => {
    if (!selectedArea) return;
    setEditingArea(selectedArea);
    setInitialParentId(selectedArea.area_padre_id);
    setAreaDialogOpen(true);
  };

  const openCreateElement = (categoryId: string) => {
    setEditingElement(null);
    setElementCategoryId(categoryId);
    setElementDialogOpen(true);
  };

  const openEditElement = (element: AreaElement) => {
    setEditingElement(element);
    setElementCategoryId(element.categoria_id);
    setElementDialogOpen(true);
  };

  const confirmAreaStatus = async () => {
    if (!areaStatusTarget) return;
    try {
      await areaStatusMutation.mutateAsync({ id: areaStatusTarget.id, active: !areaStatusTarget.es_activo });
      toast.success(areaStatusTarget.es_activo ? "El área fue desactivada." : "El área fue reactivada.");
      setAreaStatusTarget(null);
    } catch (error) {
      toast.error("No fue posible cambiar el estado del área.", { description: getErrorMessage(error) });
    }
  };

  const confirmElementStatus = async () => {
    if (!elementStatusTarget) return;
    try {
      await elementStatusMutation.mutateAsync({ id: elementStatusTarget.id, active: !elementStatusTarget.es_activo });
      toast.success(elementStatusTarget.es_activo ? "El elemento fue desactivado." : "El elemento fue reactivado.");
      setElementStatusTarget(null);
    } catch (error) {
      toast.error("No fue posible cambiar el estado del elemento.", { description: getErrorMessage(error) });
    }
  };

  if (catalogsQuery.isError) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="flex items-center gap-3 py-10 text-destructive">
          <CircleAlert className="size-5 shrink-0" />
          <div>
            <p>No fue posible cargar los catálogos de áreas.</p>
            <p className="mt-1 text-sm text-muted-foreground">Verifique su permiso y vuelva a intentarlo.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <main className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Directorio SGN</p>
          <h1 className="mt-1 text-3xl font-semibold">Áreas de instalaciones</h1>
          <p className="mt-2 max-w-4xl text-muted-foreground">
            Administre la jerarquía de áreas y los elementos arquitectónicos, instalaciones y equipamiento fijo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/home/directorio/instalaciones/areas/resumen">
              <Table2 className="size-4" /> Resumen por región
            </Link>
          </Button>
          <Button type="button" variant="outline" onClick={() => setAreaTypeDialogOpen(true)}>
            <Tags className="size-4" /> Tipos de área
          </Button>
          <Button type="button" variant="outline" onClick={() => setSubcategoryDialogOpen(true)}>
            <Layers3 className="size-4" /> Subcategorías de elementos
          </Button>
          <Button type="button" variant="outline" onClick={() => setCatalogDialogOpen(true)}>
            <Library className="size-4" /> Catálogo de elementos
          </Button>
          <Button
            type="button"
            onClick={openCreateRoot}
            disabled={!canEdit || !selectedInstallation?.es_activo}
            title={!selectedInstallation?.es_activo ? "La instalación seleccionada está inactiva" : undefined}
          >
            <Plus className="size-4" /> Agregar área principal
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Building2 className="size-5" />Instalación deportiva</CardTitle>
          <CardDescription>Seleccione la instalación cuyo árbol de áreas desea administrar.</CardDescription>
        </CardHeader>
        <CardContent>
          {catalogsQuery.isLoading ? (
            <Skeleton className="h-9 w-full max-w-2xl" />
          ) : catalogs.instalaciones.length === 0 ? (
            <p className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
              No tiene instalaciones asignadas dentro de su alcance. Solicite acceso a una instalación o a una región.
            </p>
          ) : (
            <Select
              value={effectiveInstallationId || undefined}
              onValueChange={(value) => {
                setSelectedInstallationId(value);
                setSelectedAreaId(null);
              }}
            >
              <SelectTrigger className="w-full max-w-2xl"><SelectValue placeholder="Seleccione una instalación" /></SelectTrigger>
              <SelectContent>
                {catalogs.instalaciones.map((installation) => (
                  <SelectItem key={installation.id} value={installation.id}>
                    {installation.nombre}{!installation.es_activo ? " (inactiva)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric label="Áreas" value={formatNumber(areas.length, 0)} />
        <Metric label="Áreas activas" value={formatNumber(totals.active, 0)} />
        <Metric label="Unidades activas" value={formatNumber(totals.elements, 0)} />
        <Metric label="Potencia activa" value={`${formatNumber(totals.power)} W`} />
        <Metric label="Superficie activa" value={`${formatNumber(totals.surface)} m²`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><SlidersHorizontal className="size-4" />Búsqueda y filtros</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Área, deporte, elemento o nota" className="pl-9" />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Estado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              <SelectItem value="active">Solo activas</SelectItem>
              <SelectItem value="inactive">Solo inactivas</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Tipo de área" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los tipos</SelectItem>
              {catalogs.tipos_area.map((type) => <SelectItem key={type.id} value={type.id}>{type.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sportFilter} onValueChange={setSportFilter}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Deporte" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los deportes</SelectItem>
              {catalogs.deportes.map((sport) => <SelectItem key={sport.id} value={String(sport.id)}>{sport.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select
            value={categoryFilter}
            onValueChange={(value) => {
              setCategoryFilter(value);
              setSubcategoryFilter("all");
            }}
          >
            <SelectTrigger className="w-full"><SelectValue placeholder="Categoría de elemento" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las categorías</SelectItem>
              {catalogs.categorias_elemento.map((category) => <SelectItem key={category.id} value={category.id}>{category.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={subcategoryFilter} onValueChange={setSubcategoryFilter}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Subcategoría" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las subcategorías</SelectItem>
              {categorySubcategories.map((subcategory) => (
                <SelectItem key={subcategory.id} value={subcategory.id}>
                  {subcategory.nombre}{!subcategory.es_activo ? " (inactiva)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {areasQuery.isError ? (
        <Card className="border-destructive/40">
          <CardContent className="flex items-center gap-3 py-10 text-destructive">
            <CircleAlert className="size-5" />
            <div>
              <p>No fue posible cargar las áreas.</p>
              <p className="mt-1 text-sm text-muted-foreground">{getErrorMessage(areasQuery.error)}</p>
            </div>
          </CardContent>
        </Card>
      ) : areasQuery.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(18rem,28rem)_minmax(0,1fr)]">
          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                <span className="flex items-center gap-2"><FolderTree className="size-4" />Árbol de áreas</span>
                <Badge variant="outline">{visibleAreas.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-[70vh] overflow-y-auto pr-2">
              <AreaTree
                nodes={tree}
                selectedId={selectedArea?.id ?? null}
                autoExpand={Boolean(search) || status !== "all" || typeFilter !== "all" || sportFilter !== "all" || categoryFilter !== "all" || subcategoryFilter !== "all"}
                onSelect={setSelectedAreaId}
              />
            </CardContent>
          </Card>

          {selectedArea ? (
            <AreaDetailPanel
              area={selectedArea}
              areas={areas}
              catalogs={catalogs}
              canEdit={canEdit}
              canDelete={canDelete}
              includeInactiveElements={includeInactiveElements}
              elementActionsPending={elementStatusMutation.isPending}
              onIncludeInactiveElementsChange={setIncludeInactiveElements}
              onAddSubarea={openCreateChild}
              onEditArea={openEditArea}
              onToggleArea={() => setAreaStatusTarget(selectedArea)}
              onAddElement={openCreateElement}
              onEditElement={openEditElement}
              onToggleElement={setElementStatusTarget}
            />
          ) : (
            <Card>
              <CardContent className="py-16 text-center text-muted-foreground">
                No hay áreas para los filtros seleccionados.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {areaDialogOpen && (
        <AreaFormDialog
          open={areaDialogOpen}
          area={editingArea}
          areas={areas}
          installationId={effectiveInstallationId}
          installationName={selectedInstallation?.nombre ?? "Instalación"}
          initialParentId={initialParentId}
          catalogs={catalogs}
          onOpenChange={(open) => {
            setAreaDialogOpen(open);
            if (!open) {
              setEditingArea(null);
              setInitialParentId(null);
            }
          }}
        />
      )}

      {elementDialogOpen && selectedArea && elementCategoryId && (
        <AreaElementDialog
          open={elementDialogOpen}
          area={selectedArea}
          categoryId={elementCategoryId}
          element={editingElement}
          catalogs={catalogs}
          onOpenChange={(open) => {
            setElementDialogOpen(open);
            if (!open) {
              setEditingElement(null);
              setElementCategoryId("");
            }
          }}
        />
      )}

      <ElementTypeCatalogDialog
        open={catalogDialogOpen}
        catalogs={catalogs}
        canEdit={canEdit}
        canDelete={canDelete}
        onOpenChange={setCatalogDialogOpen}
      />

      <ElementSubcategoryCatalogDialog
        open={subcategoryDialogOpen}
        catalogs={catalogs}
        canEdit={canEdit}
        canDelete={canDelete}
        onOpenChange={setSubcategoryDialogOpen}
      />

      <AreaTypeCatalogDialog
        open={areaTypeDialogOpen}
        catalogs={catalogs}
        canEdit={canEdit}
        canDelete={canDelete}
        onOpenChange={setAreaTypeDialogOpen}
      />

      <ConfirmDialog
        open={Boolean(areaStatusTarget)}
        title={areaStatusTarget?.es_activo ? "Desactivar área" : "Reactivar área"}
        description={areaStatusTarget?.es_activo
          ? `“${areaStatusTarget.nombre}” dejará de estar disponible, pero conservará sus elementos e historial. Si tiene subáreas activas, primero deberá desactivarlas.`
          : `“${areaStatusTarget?.nombre}” volverá a estar disponible para consulta y edición.`}
        pending={areaStatusMutation.isPending}
        destructive={Boolean(areaStatusTarget?.es_activo)}
        onCancel={() => setAreaStatusTarget(null)}
        onConfirm={() => void confirmAreaStatus()}
      />

      <ConfirmDialog
        open={Boolean(elementStatusTarget)}
        title={elementStatusTarget?.es_activo ? "Desactivar elemento" : "Reactivar elemento"}
        description={elementStatusTarget?.es_activo
          ? `“${elementStatusTarget.tipo_elemento}” dejará de contarse en los totales, pero conservará sus datos e historial.`
          : `“${elementStatusTarget?.tipo_elemento}” volverá a contarse en los totales del área.`}
        pending={elementStatusMutation.isPending}
        destructive={Boolean(elementStatusTarget?.es_activo)}
        onCancel={() => setElementStatusTarget(null)}
        onConfirm={() => void confirmElementStatus()}
      />
    </main>
  );
};

const Metric = ({ label, value }: { label: string; value: string }) => (
  <Card className="gap-2 py-4">
    <CardContent>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </CardContent>
  </Card>
);

const ConfirmDialog = ({
  open,
  title,
  description,
  pending,
  destructive,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  pending: boolean;
  destructive: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) => (
  <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onCancel()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>Cancelar</Button>
        <Button type="button" variant={destructive ? "destructive" : "default"} onClick={onConfirm} disabled={pending}>
          {pending ? "Guardando..." : title}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
