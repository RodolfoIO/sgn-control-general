import { useMemo } from "react";
import {
  Building2,
  ChevronRight,
  Layers3,
  Pencil,
  Plus,
  Power,
  PowerOff,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { getAreaPath } from "@/features/facilityAreas/helpers";
import type {
  AreaCatalogs,
  AreaElement,
  FacilityArea,
} from "@/interfaces/facilityAreas.interface";

interface AreaDetailPanelProps {
  area: FacilityArea;
  areas: FacilityArea[];
  catalogs: AreaCatalogs;
  canEdit: boolean;
  canDelete: boolean;
  includeInactiveElements: boolean;
  elementActionsPending: boolean;
  onIncludeInactiveElementsChange: (value: boolean) => void;
  onAddSubarea: () => void;
  onEditArea: () => void;
  onToggleArea: () => void;
  onAddElement: (categoryId: string) => void;
  onEditElement: (element: AreaElement) => void;
  onToggleElement: (element: AreaElement) => void;
}

const formatNumber = (value: number, maximumFractionDigits = 2) =>
  new Intl.NumberFormat("es-GT", { maximumFractionDigits }).format(value);

const elementDetail = (element: AreaElement) => {
  const parts: string[] = [];
  if (element.potencia_watts) parts.push(`${formatNumber(element.potencia_watts)} W/unidad`);
  if (element.largo_m) parts.push(`Largo ${formatNumber(element.largo_m)} m`);
  if (element.ancho_m) parts.push(`Ancho ${formatNumber(element.ancho_m)} m`);
  if (element.largo_m && element.ancho_m) {
    parts.push(`${formatNumber(element.cantidad * element.largo_m * element.ancho_m)} m²`);
  }
  return parts.join(" · ") || "Sin dimensiones adicionales";
};

export const AreaDetailPanel = ({
  area,
  areas,
  catalogs,
  canEdit,
  canDelete,
  includeInactiveElements,
  elementActionsPending,
  onIncludeInactiveElementsChange,
  onAddSubarea,
  onEditArea,
  onToggleArea,
  onAddElement,
  onEditElement,
  onToggleElement,
}: AreaDetailPanelProps) => {
  const path = useMemo(() => getAreaPath(areas, area.id), [area.id, areas]);
  const childAreas = useMemo(
    () => areas.filter((candidate) => candidate.area_padre_id === area.id),
    [area.id, areas],
  );
  const visibleElements = useMemo(
    () => area.elementos.filter((element) => includeInactiveElements || element.es_activo),
    [area.elementos, includeInactiveElements],
  );
  const categories = useMemo(
    () => [...catalogs.categorias_elemento].sort((a, b) => a.orden - b.orden),
    [catalogs.categorias_elemento],
  );
  const canEditElements = canEdit && area.es_activo && area.instalacion_es_activo;
  const canAddElements = canEdit && area.es_activo && area.instalacion_es_activo;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="gap-2">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                <Building2 className="size-3.5" />
                {path.map((item, index) => (
                  <span key={item.id} className="flex items-center gap-1">
                    {index > 0 && <ChevronRight className="size-3" />}
                    <span className={index === path.length - 1 ? "font-medium text-foreground" : ""}>
                      {item.nombre}
                    </span>
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-2xl">{area.nombre}</CardTitle>
                <Badge variant="outline">{area.es_activo ? "Activa" : "Inactiva"}</Badge>
                <Badge variant="secondary">{area.tipo_area}</Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {area.deportes.length > 0 ? area.deportes.map((sport) => sport.nombre).join(" · ") : "Sin deportes asignados"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={onAddSubarea} disabled={!canEdit || !area.es_activo || !area.instalacion_es_activo}>
                <Plus className="size-4" /> Subárea
              </Button>
              <Button type="button" variant="outline" onClick={onEditArea} disabled={!canEdit}>
                <Pencil className="size-4" /> Editar
              </Button>
              <Button
                type="button"
                variant={area.es_activo ? "destructive" : "default"}
                onClick={onToggleArea}
                disabled={!canDelete}
              >
                {area.es_activo ? <PowerOff className="size-4" /> : <Power className="size-4" />}
                {area.es_activo ? "Desactivar" : "Reactivar"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Elementos activos" value={formatNumber(area.elementos_activos, 0)} />
          <Metric label="Unidades" value={formatNumber(area.cantidad_elementos_activos, 0)} />
          <Metric label="Potencia total" value={`${formatNumber(area.potencia_total_watts)} W`} />
          <Metric label="Superficie" value={`${formatNumber(area.superficie_total_m2)} m²`} />
        </CardContent>
      </Card>

      {area.notas && (
        <Card>
          <CardHeader><CardTitle className="text-base">Notas</CardTitle></CardHeader>
          <CardContent><p className="whitespace-pre-wrap text-sm text-muted-foreground">{area.notas}</p></CardContent>
        </Card>
      )}

      {childAreas.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Layers3 className="size-4" />Subáreas</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {childAreas.map((child) => (
              <Badge key={child.id} variant={child.es_activo ? "outline" : "secondary"}>
                {child.nombre} · {child.tipo_area}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Switch checked={includeInactiveElements} onCheckedChange={onIncludeInactiveElementsChange} />
          <div>
            <p className="text-sm font-medium">Incluir elementos inactivos</p>
            <p className="text-xs text-muted-foreground">Los totales siempre consideran únicamente elementos activos.</p>
          </div>
        </div>
      </div>

      {!canEdit && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          Agregar o editar elementos requiere permiso de edición.
        </p>
      )}

      {!canDelete && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          Desactivar o reactivar elementos requiere permiso de eliminación.
        </p>
      )}

      {!area.es_activo && (
        <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
          El área está inactiva. Reactive el área para modificar sus elementos.
        </p>
      )}

      {categories.map((category) => {
        const categoryElements = visibleElements.filter((element) => element.categoria_id === category.id);
        const categoryTotal = area.totales_categoria.find((total) => total.categoria_id === category.id);
        const subcategories = catalogs.subcategorias_elemento
          .filter((subcategory) => subcategory.categoria_id === category.id)
          .sort((a, b) => a.orden - b.orden);

        return (
          <Card key={category.id}>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  <span>{category.nombre}</span>
                  <Badge variant="outline">{formatNumber(categoryTotal?.cantidad_elementos ?? 0, 0)} unidades activas</Badge>
                </CardTitle>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onAddElement(category.id)}
                  disabled={!canAddElements}
                  title={!canEdit ? "Agregar elementos requiere permiso de edición" : undefined}
                >
                  <Plus className="size-4" />
                  {category.codigo === "arquitectonicos"
                    ? "Agregar arquitectónico"
                    : "Agregar instalación o equipamiento"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {categoryElements.length === 0 ? (
                <p className="rounded-md border border-dashed p-5 text-center text-sm text-muted-foreground">
                  No hay elementos registrados en esta categoría.
                </p>
              ) : subcategories.map((subcategory) => {
                const elements = categoryElements.filter((element) => element.subcategoria_id === subcategory.id);
                if (elements.length === 0) return null;
                const subcategoryTotal = area.totales_subcategoria.find(
                  (total) => total.subcategoria_id === subcategory.id,
                );

                return (
                  <section key={subcategory.id} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-muted-foreground">{subcategory.nombre}</h3>
                      <span className="text-xs text-muted-foreground">
                        {formatNumber(subcategoryTotal?.cantidad_elementos ?? 0, 0)} unidades
                        {subcategoryTotal?.potencia_total_watts ? ` · ${formatNumber(subcategoryTotal.potencia_total_watts)} W` : ""}
                        {subcategoryTotal?.superficie_total_m2 ? ` · ${formatNumber(subcategoryTotal.superficie_total_m2)} m²` : ""}
                      </span>
                    </div>
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 font-medium">Elemento</th>
                            <th className="px-3 py-2 font-medium">Cantidad</th>
                            <th className="px-3 py-2 font-medium">Detalle técnico</th>
                            <th className="px-3 py-2 font-medium">Estado</th>
                            <th className="px-3 py-2 text-right font-medium">Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {elements.map((element) => (
                            <tr key={element.id} className="border-t align-top">
                              <td className="px-3 py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-medium">{element.tipo_elemento}</p>
                                  {element.aplicacion_arquitectonica && (
                                    <Badge variant="secondary">{applicationLabel(element.aplicacion_arquitectonica)}</Badge>
                                  )}
                                </div>
                                {(element.codigo_insumo || element.codigo_presentacion) && (
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {element.codigo_insumo ? `Insumo: ${element.codigo_insumo}` : "Sin código de insumo"}
                                    {" · "}
                                    {element.codigo_presentacion ? `Presentación: ${element.codigo_presentacion}` : "Sin código de presentación"}
                                  </p>
                                )}
                                {element.notas && <p className="mt-1 max-w-md text-xs text-muted-foreground">{element.notas}</p>}
                              </td>
                              <td className="px-3 py-3">{formatNumber(element.cantidad, 0)}</td>
                              <td className="px-3 py-3 text-muted-foreground">{elementDetail(element)}</td>
                              <td className="px-3 py-3"><Badge variant="outline">{element.es_activo ? "Activo" : "Inactivo"}</Badge></td>
                              <td className="px-3 py-3">
                                <div className="flex justify-end gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={!canEditElements}
                                    onClick={() => onEditElement(element)}
                                  >
                                    <Pencil className="size-4" /> Editar
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={!canDelete || !area.es_activo || !area.instalacion_es_activo || elementActionsPending}
                                    onClick={() => onToggleElement(element)}
                                  >
                                    {element.es_activo ? <PowerOff className="size-4" /> : <Power className="size-4" />}
                                    {element.es_activo ? "Desactivar" : "Reactivar"}
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

const Metric = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg border bg-muted/20 p-3">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="mt-1 font-semibold tabular-nums">{value}</p>
  </div>
);

const applicationLabel = (application: string) => {
  switch (application) {
    case "piso": return "Piso";
    case "pared": return "Pared";
    case "techo": return "Techo";
    default: return "Otro";
  }
};
