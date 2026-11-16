import { useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Power, PowerOff } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { elementTypeFormSchema } from "@/features/facilityAreas/schemas";
import type {
  AreaCatalogs,
  ElementType,
} from "@/interfaces/facilityAreas.interface";
import {
  useChangeElementTypeStatusMutation,
  useSaveElementTypeMutation,
} from "@/queries/useFacilityAreasQuery";

interface ElementTypeCatalogDialogProps {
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

export const ElementTypeCatalogDialog = ({
  open,
  catalogs,
  canEdit,
  canDelete,
  onOpenChange,
}: ElementTypeCatalogDialogProps) => {
  const saveMutation = useSaveElementTypeMutation();
  const statusMutation = useChangeElementTypeStatusMutation();
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [editingType, setEditingType] = useState<ElementType | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [name, setName] = useState("");
  const [application, setApplication] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const categories = useMemo(
    () => [...catalogs.categorias_elemento].sort((a, b) => a.orden - b.orden),
    [catalogs.categorias_elemento],
  );
  const effectiveCategoryId = categoryId || categories[0]?.id || "";
  const effectiveCategory = categories.find((category) => category.id === effectiveCategoryId);
  const requiresApplication = effectiveCategory?.codigo === "arquitectonicos";
  const categorySubcategories = useMemo(
    () => catalogs.subcategorias_elemento
      .filter(
        (subcategory) =>
          subcategory.categoria_id === effectiveCategoryId && subcategory.es_activo,
      )
      .sort((a, b) => a.orden - b.orden),
    [catalogs.subcategorias_elemento, effectiveCategoryId],
  );
  const effectiveSubcategoryId = categorySubcategories.some(
    (subcategory) => subcategory.id === subcategoryId,
  )
    ? subcategoryId
    : categorySubcategories[0]?.id || "";
  const visibleTypes = useMemo(
    () => catalogs.tipos_elemento
      .filter((type) => type.subcategoria_id === effectiveSubcategoryId)
      .sort((a, b) => {
        if (a.es_activo !== b.es_activo) return a.es_activo ? -1 : 1;
        return a.nombre.localeCompare(b.nombre, "es");
      }),
    [catalogs.tipos_elemento, effectiveSubcategoryId],
  );

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingType(null);
    setName("");
    setApplication("");
    setFormError(null);
  };

  const openCreate = () => {
    if (!canDelete || !effectiveSubcategoryId) return;
    setEditingType(null);
    setName("");
    setApplication("");
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (type: ElementType) => {
    if (!canEdit) return;
    setEditingType(type);
    setName(type.nombre);
    setApplication(type.aplicacion_arquitectonica ?? "");
    setFormError(null);
    setEditorOpen(true);
  };

  const saveType = async () => {
    const parsed = elementTypeFormSchema.safeParse({
      subcategoria_id: effectiveSubcategoryId,
      nombre: name,
      aplicacion_arquitectonica: requiresApplication ? application : "",
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Revise el nombre del tipo.");
      return;
    }
    if (requiresApplication && !application) {
      setFormError("Seleccione si el elemento arquitectónico es de piso, pared, techo u otro.");
      return;
    }

    try {
      await saveMutation.mutateAsync({
        id: editingType?.id ?? null,
        subcategoria_id: parsed.data.subcategoria_id,
        nombre: parsed.data.nombre,
        aplicacion_arquitectonica: requiresApplication
          ? parsed.data.aplicacion_arquitectonica || null
          : null,
      });
      toast.success(editingType ? "El tipo fue actualizado." : "El tipo fue agregado.");
      closeEditor();
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  };

  const toggleStatus = async (type: ElementType) => {
    if (!canDelete) return;
    try {
      await statusMutation.mutateAsync({ id: type.id, active: !type.es_activo });
      toast.success(type.es_activo ? "El tipo fue desactivado." : "El tipo fue reactivado.");
    } catch (error) {
      toast.error("No fue posible cambiar el estado del tipo.", {
        description: getErrorMessage(error),
      });
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) closeEditor();
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Catálogo de elementos</DialogTitle>
          <DialogDescription>
            Las categorías son fijas. Las subcategorías y los tipos de elemento son ampliables.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Categoría</Label>
            <Select
              value={effectiveCategoryId}
              onValueChange={(value) => {
                setCategoryId(value);
                setSubcategoryId("");
                closeEditor();
              }}
            >
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>{category.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Subcategoría activa</Label>
            <Select
              value={effectiveSubcategoryId}
              onValueChange={(value) => {
                setSubcategoryId(value);
                closeEditor();
              }}
            >
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {categorySubcategories.map((subcategory) => (
                  <SelectItem key={subcategory.id} value={subcategory.id}>{subcategory.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {categorySubcategories.length === 0 && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            Esta categoría no tiene subcategorías activas. Use “Subcategorías de elementos” para agregar o reactivar una.
          </p>
        )}

        <div className="flex items-center justify-between gap-3 border-t pt-4">
          <div>
            <p className="font-medium">Tipos disponibles</p>
            <p className="text-sm text-muted-foreground">{visibleTypes.length} tipos registrados</p>
          </div>
          <Button type="button" onClick={openCreate} disabled={!canDelete || !effectiveSubcategoryId}>
            <Plus className="size-4" /> Agregar tipo
          </Button>
        </div>

        {!canDelete && (
          <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
            Agregar tipos requiere permiso de eliminación. Editar información requiere permiso de edición.
          </p>
        )}

        <div className="divide-y rounded-lg border">
          {visibleTypes.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Esta subcategoría no tiene tipos registrados.</p>
          ) : visibleTypes.map((type) => (
            <div key={type.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="flex items-center gap-2">
                <span className="font-medium">{type.nombre}</span>
                <Badge variant="outline">{type.es_activo ? "Activo" : "Inactivo"}</Badge>
                {type.aplicacion_arquitectonica && (
                  <Badge variant="secondary">{applicationLabel(type.aplicacion_arquitectonica)}</Badge>
                )}
              </div>
              <div className="flex gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={!canEdit}
                  onClick={() => openEdit(type)}
                >
                  <Pencil className="size-4" /> Editar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={!canDelete || statusMutation.isPending}
                  onClick={() => void toggleStatus(type)}
                >
                  {type.es_activo ? <PowerOff className="size-4" /> : <Power className="size-4" />}
                  {type.es_activo ? "Desactivar" : "Reactivar"}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {editorOpen && (
          <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
            <p className="font-medium">{editingType ? "Editar tipo" : "Nuevo tipo"}</p>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={160}
              placeholder="Nombre del tipo de elemento"
            />
            {requiresApplication && (
              <div className="space-y-2">
                <Label>Aplicación arquitectónica</Label>
                <Select value={application || undefined} onValueChange={setApplication}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="Seleccione piso, pared, techo u otro" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="piso">Piso</SelectItem>
                    <SelectItem value="pared">Pared</SelectItem>
                    <SelectItem value="techo">Techo</SelectItem>
                    <SelectItem value="otro">Otro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeEditor}>Cancelar</Button>
              <Button type="button" onClick={() => void saveType()} disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                Guardar tipo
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

const applicationLabel = (application: string) => {
  switch (application) {
    case "piso": return "Piso";
    case "pared": return "Pared";
    case "techo": return "Techo";
    default: return "Otro";
  }
};
