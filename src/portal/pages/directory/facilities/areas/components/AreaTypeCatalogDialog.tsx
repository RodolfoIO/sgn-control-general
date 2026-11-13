import { useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Power, PowerOff, Tags } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import type {
  AreaCatalogs,
  AreaType,
} from "@/interfaces/facilityAreas.interface";
import {
  useChangeAreaTypeStatusMutation,
  useSaveAreaTypeMutation,
} from "@/queries/useFacilityAreasQuery";

interface AreaTypeCatalogDialogProps {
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

export const AreaTypeCatalogDialog = ({
  open,
  catalogs,
  canEdit,
  canDelete,
  onOpenChange,
}: AreaTypeCatalogDialogProps) => {
  const saveMutation = useSaveAreaTypeMutation();
  const statusMutation = useChangeAreaTypeStatusMutation();
  const [editingType, setEditingType] = useState<AreaType | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [includeInactive, setIncludeInactive] = useState(true);
  const [statusTarget, setStatusTarget] = useState<AreaType | null>(null);

  const visibleTypes = useMemo(
    () => catalogs.tipos_area
      .filter((type) => includeInactive || type.es_activo)
      .sort((left, right) => {
        if (left.es_activo !== right.es_activo) return left.es_activo ? -1 : 1;
        return left.nombre.localeCompare(right.nombre, "es", { sensitivity: "base" });
      }),
    [catalogs.tipos_area, includeInactive],
  );

  const resetEditor = () => {
    setEditingType(null);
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
    if (!canDelete) return;
    setEditingType(null);
    setName("");
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (type: AreaType) => {
    if (!canEdit) return;
    setEditingType(type);
    setName(type.nombre);
    setFormError(null);
    setEditorOpen(true);
  };

  const saveType = async () => {
    const normalized = name.trim().replace(/\s+/g, " ");
    if (normalized.length < 2 || normalized.length > 160) {
      setFormError("El nombre debe tener entre 2 y 160 caracteres.");
      return;
    }

    try {
      await saveMutation.mutateAsync({
        id: editingType?.id ?? null,
        nombre: normalized,
      });
      toast.success(editingType ? "El tipo de área fue actualizado." : "El tipo de área fue agregado.");
      resetEditor();
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  };

  const confirmStatusChange = async () => {
    if (!statusTarget) return;
    try {
      await statusMutation.mutateAsync({ id: statusTarget.id, active: !statusTarget.es_activo });
      toast.success(
        statusTarget.es_activo
          ? "El tipo de área fue eliminado del catálogo. Las áreas existentes conservan la referencia."
          : "El tipo de área fue reactivado.",
      );
      setStatusTarget(null);
    } catch (error) {
      toast.error("No fue posible cambiar el estado del tipo de área.", {
        description: getErrorMessage(error),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tags className="size-5" /> Tipos de área
          </DialogTitle>
          <DialogDescription>
            Agregue, renombre, elimine del catálogo o reactive tipos. Las áreas existentes conservan su tipo histórico.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={includeInactive} onCheckedChange={setIncludeInactive} />
            Mostrar tipos eliminados del catálogo
          </label>
          <Button type="button" onClick={openCreate} disabled={!canDelete}>
            <Plus className="size-4" /> Agregar tipo
          </Button>
        </div>

        {!canDelete && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            Agregar o eliminar tipos requiere permiso de eliminación. Renombrar requiere permiso de edición.
          </p>
        )}

        <div className="divide-y rounded-lg border">
          {visibleTypes.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No hay tipos de área para mostrar.</p>
          ) : visibleTypes.map((type) => (
            <div key={type.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="flex items-center gap-2">
                <span className="font-medium">{type.nombre}</span>
                <Badge variant="outline">{type.es_activo ? "Activo" : "Eliminado del catálogo"}</Badge>
              </div>
              <div className="flex gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={!canEdit}
                  onClick={() => openEdit(type)}
                >
                  <Pencil className="size-4" /> Renombrar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={!canDelete || statusMutation.isPending}
                  onClick={() => setStatusTarget(type)}
                >
                  {type.es_activo ? <PowerOff className="size-4" /> : <Power className="size-4" />}
                  {type.es_activo ? "Eliminar" : "Reactivar"}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {editorOpen && (
          <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
            <p className="font-medium">{editingType ? "Renombrar tipo de área" : "Nuevo tipo de área"}</p>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={160}
              placeholder="Ej. Sala de musculación"
            />
            {formError && <p className="text-sm text-destructive">{formError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={resetEditor}>Cancelar</Button>
              <Button type="button" onClick={() => void saveType()} disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
                Guardar tipo
              </Button>
            </div>
          </div>
        )}

        {statusTarget && (
          <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <p className="font-medium">
              {statusTarget.es_activo ? "Eliminar del catálogo" : "Reactivar tipo de área"}
            </p>
            <p className="text-sm text-muted-foreground">
              {statusTarget.es_activo
                ? `“${statusTarget.nombre}” dejará de ofrecerse para nuevas áreas. Las áreas que ya lo usan conservarán su información.`
                : `“${statusTarget.nombre}” volverá a estar disponible para nuevas áreas.`}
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
                    ? "Eliminar del catálogo"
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
