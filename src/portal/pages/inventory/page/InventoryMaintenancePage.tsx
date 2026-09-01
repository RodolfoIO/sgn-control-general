import { useState } from "react";
import { ExternalLink, Pencil, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import {
  formatInventoryCurrency,
  formatInventoryDate,
} from "@/features/inventory/format";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type { InventoryMaintenance } from "@/interfaces/inventory/inventory.interface";
import { useInventoryMaintenanceQuery } from "@/queries/inventory/useInventoryQuery";
import { useAuthStore } from "@/store/auth.store";
import { InventoryMaintenanceDialog } from "../components/InventoryMaintenanceDialog";
import {
  InventoryEmptyState,
  InventoryErrorState,
  InventoryLoadingState,
} from "../components/InventoryPageState";

const InventoryMaintenancePage = () => {
  const user = useAuthStore((state) => state.user);
  const { canEdit } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.inventoryMaintenance,
    user,
  );
  const maintenanceQuery = useInventoryMaintenanceQuery();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryMaintenance>();

  const openNew = () => {
    setEditing(undefined);
    setDialogOpen(true);
  };

  const openEdit = (maintenance: InventoryMaintenance) => {
    setEditing(maintenance);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Mantenimientos de bienes</h2>
          <p className="text-sm text-muted-foreground">
            Historial durable de mantenimientos y reparaciones ya realizados.
          </p>
        </div>
        {canEdit && (
          <Button type="button" onClick={openNew}>
            <Plus className="h-4 w-4" /> Registrar trabajo
          </Button>
        )}
      </div>

      {maintenanceQuery.isLoading ? (
        <InventoryLoadingState />
      ) : maintenanceQuery.isError ? (
        <InventoryErrorState onRetry={() => void maintenanceQuery.refetch()} />
      ) : maintenanceQuery.data?.length === 0 ? (
        <InventoryEmptyState message="Aún no hay mantenimientos ni reparaciones registrados." />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                  <th className="p-3 font-medium">Bien</th>
                  <th className="p-3 font-medium">Tipo</th>
                  <th className="p-3 font-medium">Fecha</th>
                  <th className="p-3 font-medium">Trabajo</th>
                  <th className="p-3 font-medium">Proveedor</th>
                  <th className="p-3 text-right font-medium">Costo</th>
                  <th className="p-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {maintenanceQuery.data?.map((maintenance) => (
                  <tr key={maintenance.id} className="border-b last:border-0">
                    <td className="p-3">
                      <p className="font-medium">{maintenance.inventoryNumber}</p>
                      <p className="max-w-52 truncate text-xs text-muted-foreground">{maintenance.assetDescription}</p>
                    </td>
                    <td className="p-3"><Badge variant="outline" className="capitalize">{maintenance.type}</Badge></td>
                    <td className="p-3">{formatInventoryDate(maintenance.performedDate)}</td>
                    <td className="max-w-72 p-3"><p className="line-clamp-2">{maintenance.description}</p></td>
                    <td className="p-3">{maintenance.provider}</td>
                    <td className="p-3 text-right">{maintenance.cost === null ? "—" : formatInventoryCurrency(maintenance.cost)}</td>
                    <td className="p-3">
                      <div className="flex justify-end gap-1">
                        {maintenance.evidenceUrl && (
                          <Button asChild type="button" size="icon" variant="ghost">
                            <a href={maintenance.evidenceUrl} target="_blank" rel="noreferrer" aria-label="Abrir evidencia"><ExternalLink className="h-4 w-4" /></a>
                          </Button>
                        )}
                        {canEdit && (
                          <Button type="button" size="icon" variant="ghost" aria-label="Corregir registro" onClick={() => openEdit(maintenance)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {dialogOpen && <InventoryMaintenanceDialog
        key={`${editing?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        maintenance={editing}
      />}
    </div>
  );
};

export default InventoryMaintenancePage;
