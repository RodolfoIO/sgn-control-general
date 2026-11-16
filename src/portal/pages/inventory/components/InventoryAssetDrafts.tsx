import { FilePenLine, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  useConfirmInventoryAssetDraftMutation,
  useDiscardInventoryAssetDraftMutation,
  useInventoryAssetDraftsQuery,
} from "@/queries/inventory/useInventoryQuery";
import {
  InventoryEmptyState,
  InventoryErrorState,
  InventoryLoadingState,
} from "./InventoryPageState";

const dateFormatter = new Intl.DateTimeFormat("es-GT", {
  dateStyle: "medium",
  timeStyle: "short",
});

export const InventoryAssetDrafts = ({
  onEdit,
}: {
  onEdit: (id: string) => void;
}) => {
  const draftsQuery = useInventoryAssetDraftsQuery();
  const confirmDraft = useConfirmInventoryAssetDraftMutation();
  const discardDraft = useDiscardInventoryAssetDraftMutation();

  const handleConfirm = async (id: string, version: number) => {
    if (!window.confirm("¿Confirmar esta alta? Los bienes quedarán disponibles en Inventarios.")) {
      return;
    }
    try {
      const result = await confirmDraft.mutateAsync({ id, version });
      toast.success(`Se confirmaron ${result.assetCount} bienes`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo confirmar el borrador",
      );
    }
  };

  const handleDiscard = async (id: string, version: number) => {
    if (!window.confirm("¿Descartar este borrador? Ya no aparecerá como pendiente.")) {
      return;
    }
    try {
      await discardDraft.mutateAsync({ id, version });
      toast.success("Borrador descartado");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo descartar el borrador",
      );
    }
  };

  if (draftsQuery.isLoading) return <InventoryLoadingState />;
  if (draftsQuery.isError) {
    return <InventoryErrorState onRetry={() => void draftsQuery.refetch()} />;
  }
  if (!draftsQuery.data?.length) {
    return (
      <InventoryEmptyState message="No hay borradores de alta pendientes." />
    );
  }

  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full min-w-190 text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-muted-foreground">
              <th className="p-3 font-medium">Descripción</th>
              <th className="p-3 font-medium">Requisición</th>
              <th className="p-3 text-center font-medium">Bienes</th>
              <th className="p-3 font-medium">Última actualización</th>
              <th className="p-3 text-right font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {draftsQuery.data.map((draft) => (
              <tr key={draft.id} className="border-b last:border-0">
                <td className="max-w-80 p-3">
                  <p className="truncate font-medium">
                    {draft.description || "Sin descripción"}
                  </p>
                </td>
                <td className="p-3">{draft.requisitionKey || draft.purchaseVoucherKey || "Sin seleccionar"}</td>
                <td className="p-3 text-center">{draft.assetCount}</td>
                <td className="p-3">
                  {dateFormatter.format(new Date(draft.updatedAt))}
                </td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(draft.id)}
                    >
                      <FilePenLine className="h-4 w-4" /> Continuar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={confirmDraft.isPending || discardDraft.isPending}
                      onClick={() => void handleConfirm(draft.id, draft.version)}
                    >
                      <RotateCcw className="h-4 w-4" /> Confirmar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Descartar borrador"
                      disabled={confirmDraft.isPending || discardDraft.isPending}
                      onClick={() => void handleDiscard(draft.id, draft.version)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
};
