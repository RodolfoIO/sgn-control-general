import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { inventoryTypeSchema } from "@/features/inventory/schemas";
import {
  useChangeInventoryTypeStatusMutation,
  useCreateInventoryTypeMutation,
  useInventoryTypesQuery,
  useRenameInventoryTypeMutation,
} from "@/queries/inventory/useInventoryQuery";
import { Pencil, Power } from "lucide-react";

interface InventoryTypesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canEdit: boolean;
  canDelete: boolean;
}

export const InventoryTypesDialog = ({
  open,
  onOpenChange,
  canEdit,
  canDelete,
}: InventoryTypesDialogProps) => {
  const [name, setName] = useState("");
  const typesQuery = useInventoryTypesQuery();
  const createType = useCreateInventoryTypeMutation();
  const renameType = useRenameInventoryTypeMutation();
  const changeStatus = useChangeInventoryTypeStatusMutation();

  const handleCreate = async () => {
    const result = inventoryTypeSchema.safeParse({ name });
    if (!result.success) {
      toast.error(result.error.issues[0]?.message ?? "Nombre inválido");
      return;
    }
    try {
      await createType.mutateAsync(result.data.name);
      setName("");
      toast.success("Tipo creado");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo crear el tipo");
    }
  };

  const handleRename = async (id: string, currentName: string) => {
    const nextName = window.prompt("Nuevo nombre del tipo", currentName);
    if (nextName === null) return;
    const result = inventoryTypeSchema.safeParse({ name: nextName });
    if (!result.success) {
      toast.error(result.error.issues[0]?.message ?? "Nombre inválido");
      return;
    }
    try {
      await renameType.mutateAsync({ id, name: result.data.name });
      toast.success("Tipo actualizado");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar el tipo");
    }
  };

  const handleStatus = async (id: string, isActive: boolean) => {
    try {
      await changeStatus.mutateAsync({ id, isActive: !isActive });
      toast.success(isActive ? "Tipo desactivado" : "Tipo activado");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo cambiar el estado");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tipos de bien</DialogTitle>
          <DialogDescription>
            Los tipos desactivados permanecen en el historial y no aparecen en nuevas altas.
          </DialogDescription>
        </DialogHeader>
        {canEdit && (
          <div className="flex gap-2">
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nuevo tipo" />
            <Button type="button" onClick={() => void handleCreate()} disabled={createType.isPending}>
              Agregar
            </Button>
          </div>
        )}
        <div className="max-h-96 space-y-2 overflow-y-auto">
          {(typesQuery.data ?? []).map((type) => (
            <div key={type.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <div>
                <p className="font-medium">{type.name}</p>
                <p className="text-xs text-muted-foreground">{type.isActive ? "Activo" : "Inactivo"}</p>
              </div>
              <div className="flex gap-2">
                {canEdit && (
                  <Button type="button" size="icon" variant="outline" aria-label={`Editar ${type.name}`} onClick={() => void handleRename(type.id, type.name)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
                {canDelete && (
                  <Button type="button" size="icon" variant="outline" aria-label={`${type.isActive ? "Desactivar" : "Activar"} ${type.name}`} onClick={() => void handleStatus(type.id, type.isActive)}>
                    <Power className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};
