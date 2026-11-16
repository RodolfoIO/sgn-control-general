import { useMemo, useState } from "react";
import { Layers3, Loader2, Pencil, Plus, Power, PowerOff } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";
import { elementSubcategoryFormSchema } from "@/features/facilityAreas/schemas";
import type {
  AreaCatalogs,
  ElementSubcategory,
} from "@/interfaces/facilityAreas.interface";
import {
  useChangeElementSubcategoryStatusMutation,
  useSaveElementSubcategoryMutation,
} from "@/queries/useFacilityAreasQuery";

interface ElementSubcategoryCatalogDialogProps {
  open: boolean;
  catalogs: AreaCatalogs;
  canEdit: boolean;
  canDelete: boolean;
  onOpenChange: (open: boolean) => void;
}

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

export const ElementSubcategoryCatalogDialog = ({
  open,
  catalogs,
  canEdit,
  canDelete,
  onOpenChange,
}: ElementSubcategoryCatalogDialogProps) => {
  const saveMutation = useSaveElementSubcategoryMutation();
  const statusMutation = useChangeElementSubcategoryStatusMutation();
  const [categoryId, setCategoryId] = useState("");
  const [editingSubcategory, setEditingSubcategory] = useState<ElementSubcategory | null>(null);
  const [statusTarget, setStatusTarget] = useState<ElementSubcategory | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [includeInactive, setIncludeInactive] = useState(true);

  const categories = useMemo(
    () => [...catalogs.categorias_elemento].sort((left, right) => left.orden - right.orden),
    [catalogs.categorias_elemento],
  );
  const effectiveCategoryId = categoryId || categories[0]?.id || "";
  const effectiveCategory = categories.find((category) => category.id === effectiveCategoryId);
  const categorySubcategories = useMemo(
    () => catalogs.subcategorias_elemento
      .filter((subcategory) => subcategory.categoria_id === effectiveCategoryId)
      .sort((left, right) => left.orden - right.orden),
    [catalogs.subcategorias_elemento, effectiveCategoryId],
  );
  const visibleSubcategories = useMemo(
    () => categorySubcategories.filter((subcategory) => includeInactive || subcategory.es_activo),
    [categorySubcategories, includeInactive],
  );

  const resetEditor = () => {
    setEditingSubcategory(null);
    setEditorOpen(false);
    setName("");
    setFormError(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetEditor();
      setStatusTarget(null);
    }
    onOpenChange(nextOpen);
  };

  const openCreate = () => {
    if (!canDelete || !effectiveCategoryId) return;
    setEditingSubcategory(null);
    setName("");
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (subcategory: ElementSubcategory) => {
    if (!canEdit) return;
    setEditingSubcategory(subcategory);
    setName(subcategory.nombre);
    setFormError(null);
    setEditorOpen(true);
  };

  const saveSubcategory = async () => {
    const parsed = elementSubcategoryFormSchema.safeParse({
      categoria_id: effectiveCategoryId,
      nombre: name,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Revise el nombre de la subcategoría.");
      return;
    }

    try {
      await saveMutation.mutateAsync({
        id: editingSubcategory?.id ?? null,
        categoria_id: parsed.data.categoria_id,
        nombre: parsed.data.nombre,
      });
      toast.success(
        editingSubcategory
          ? "La subcategoría fue actualizada."
          : "La subcategoría fue agregada.",
      );
      resetEditor();
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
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
          ? "La subcategoría fue retirada del catálogo."
          : "La subcategoría fue reactivada.",
      );
      setStatusTarget(null);
    } catch (error) {
      toast.error("No fue posible cambiar el estado de la subcategoría.", {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers3 className="size-5" /> Subcategorías de elementos
          </DialogTitle>
          <DialogDescription>
            Las categorías son fijas. Administre aquí las subcategorías que agrupan los tipos de elemento.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <p className="text-sm font-medium">Categoría</p>
          <Select
            value={effectiveCategoryId || undefined}
            onValueChange={(value) => {
              setCategoryId(value);
              resetEditor();
              setStatusTarget(null);
            }}
          >
            <SelectTrigger className="w-full"><SelectValue placeholder="Seleccione una categoría" /></SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>{category.nombre}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={includeInactive} onCheckedChange={setIncludeInactive} />
            Mostrar subcategorías retiradas
          </label>
          <Button
            type="button"
            onClick={openCreate}
            disabled={!canDelete || !effectiveCategoryId}
          >
            <Plus className="size-4" /> Agregar subcategoría
          </Button>
        </div>

        {!canDelete && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            Agregar, retirar o reactivar requiere permiso de eliminación. Renombrar requiere permiso de edición.
          </p>
        )}

        <div className="divide-y rounded-lg border">
          {visibleSubcategories.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              {effectiveCategory
                ? `La categoría “${effectiveCategory.nombre}” no tiene subcategorías para mostrar.`
                : "Seleccione una categoría."}
            </p>
          ) : visibleSubcategories.map((subcategory) => {
            const typeCount = catalogs.tipos_elemento.filter(
              (type) => type.subcategoria_id === subcategory.id,
            ).length;

            return (
              <div key={subcategory.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{subcategory.nombre}</span>
                    <Badge variant="outline">
                      {subcategory.es_activo ? "Activa" : "Retirada del catálogo"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {typeCount} {typeCount === 1 ? "tipo registrado" : "tipos registrados"}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={!canEdit}
                    onClick={() => openEdit(subcategory)}
                  >
                    <Pencil className="size-4" /> Renombrar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={!canDelete || statusMutation.isPending}
                    onClick={() => setStatusTarget(subcategory)}
                  >
                    {subcategory.es_activo
                      ? <PowerOff className="size-4" />
                      : <Power className="size-4" />}
                    {subcategory.es_activo ? "Retirar" : "Reactivar"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {editorOpen && (
          <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
            <p className="font-medium">
              {editingSubcategory ? "Renombrar subcategoría" : "Nueva subcategoría"}
            </p>
            <p className="text-sm text-muted-foreground">{effectiveCategory?.nombre}</p>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={160}
              placeholder="Ej. Cerramientos perimetrales"
            />
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={resetEditor}>Cancelar</Button>
              <Button type="button" onClick={() => void saveSubcategory()} disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                Guardar subcategoría
              </Button>
            </div>
          </div>
        )}

        {statusTarget && (
          <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <p className="font-medium">
              {statusTarget.es_activo ? "Retirar subcategoría" : "Reactivar subcategoría"}
            </p>
            <p className="text-sm text-muted-foreground">
              {statusTarget.es_activo
                ? `“${statusTarget.nombre}” y sus tipos dejarán de ofrecerse para nuevos registros. Los elementos existentes conservarán su clasificación e historial.`
                : `“${statusTarget.nombre}” y sus tipos activos volverán a estar disponibles para nuevos registros.`}
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setStatusTarget(null)}>Cancelar</Button>
              <Button
                type="button"
                variant={statusTarget.es_activo ? "destructive" : "default"}
                onClick={() => void confirmStatusChange()}
                disabled={statusMutation.isPending}
              >
                {statusMutation.isPending
                  ? "Guardando..."
                  : statusTarget.es_activo
                    ? "Retirar del catálogo"
                    : "Reactivar"}
              </Button>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>Cerrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
