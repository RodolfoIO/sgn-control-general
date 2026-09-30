import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatInventoryCurrency, formatInventoryDate } from "@/features/inventory/format";
import { useInventoryAssetDetailQuery } from "@/queries/inventory/useInventoryQuery";
import { useAuthStore } from "@/store/auth.store";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { ArrowLeft, ExternalLink, Pencil } from "lucide-react";
import { Link, useParams } from "react-router";
import { useState } from "react";
import { InventoryEmptyState, InventoryErrorState, InventoryLoadingState } from "../components/InventoryPageState";
import { InventoryAssetEditDialog } from "../components/InventoryAssetEditDialog";

const InventoryAssetDetailPage = () => {
  const { id = "" } = useParams();
  const detailQuery = useInventoryAssetDetailQuery(id);
  const user = useAuthStore((state) => state.user);
  const { canEdit } = useGetPermissionsByPage(PAGE_PERMISSIONS.inventoryAssets, user);
  const [editOpen, setEditOpen] = useState(false);

  if (detailQuery.isLoading) return <InventoryLoadingState />;
  if (detailQuery.isError || !detailQuery.data) {
    return <InventoryErrorState message="No fue posible cargar el detalle del bien." onRetry={() => void detailQuery.refetch()} />;
  }

  const { asset, transfers, maintenance } = detailQuery.data;
  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" className="px-0"><Link to="/home/inventario/bienes"><ArrowLeft className="h-4 w-4" /> Volver a bienes</Link></Button>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div><p className="text-sm text-muted-foreground">Número de inventario</p><h2 className="text-2xl font-semibold">{asset.inventoryNumber ?? "Sin número"}</h2><p className="text-muted-foreground">{asset.description}</p></div>
        <div className="flex gap-2"><Badge variant="outline" className="w-fit">{asset.assetType}</Badge>{canEdit && <Button type="button" variant="outline" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Editar</Button>}</div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <InfoCard label="Valor" value={formatInventoryCurrency(asset.value)} />
        <InfoCard label="Responsable actual" value={asset.responsibleName ?? "Sin responsable"} />
        <InfoCard label="Instalación actual" value={asset.facilityName ?? "Sin instalación"} />
        <InfoCard label="Última entrega" value={formatInventoryDate(asset.lastTransferDate)} />
      </div>

      <Card><CardHeader><CardTitle>Datos de alta</CardTitle></CardHeader><CardContent className="grid gap-4 text-sm md:grid-cols-2 xl:grid-cols-4">
        <Info label="Marca" value={asset.brand || "Sin marca"} />
        <Info label="Modelo" value={asset.model || "Sin modelo"} />
        <Info label="Serie" value={asset.serialNumber || "Sin serie"} />
        <Info label="Requisición" value={asset.requisition?.displayKey ?? "Sin requisición"} />
        <Info label="Vale de compra" value={asset.purchaseVoucher?.displayKey ?? "Sin vale de compra"} />
        <Info label="Método de compra" value={asset.purchaseMethod === "voucher" ? "Vale de compra" : "Requisición"} />
        <Info label="Acción" value={asset.requisition?.action ?? "—"} />
        <Info label="Fecha de registro" value={new Date(asset.createdAt).toLocaleDateString("es-GT")} />
      </CardContent></Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardHeader><CardTitle>Historial de traslados</CardTitle></CardHeader><CardContent className="space-y-3">
          {transfers.length === 0 ? <InventoryEmptyState message="Este bien no tiene traslados." /> : transfers.map((transfer) => (
            <div key={transfer.voucherId} className="rounded-lg border p-4">
              <div className="flex items-center justify-between gap-3"><strong>{transfer.correlation}</strong><span className="text-sm text-muted-foreground">{formatInventoryDate(transfer.transferDate)}</span></div>
              <p className="mt-2 text-sm">{transfer.originFacilityName} → {transfer.destinationFacilityName}</p>
              <p className="text-xs text-muted-foreground">{transfer.originResponsibleName} → {transfer.destinationResponsibleName}</p>
            </div>
          ))}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Historial técnico</CardTitle></CardHeader><CardContent className="space-y-3">
          {maintenance.length === 0 ? <InventoryEmptyState message="Este bien no tiene mantenimientos ni reparaciones." /> : maintenance.map((item) => (
            <div key={item.id} className="rounded-lg border p-4">
              <div className="flex items-center justify-between gap-3"><strong className="capitalize">{item.type}</strong><span className="text-sm text-muted-foreground">{formatInventoryDate(item.performedDate)}</span></div>
              <p className="mt-2 text-sm">{item.description}</p>
              <p className="text-xs text-muted-foreground">{item.provider}{item.cost !== null ? ` · ${formatInventoryCurrency(item.cost)}` : ""}</p>
              {item.evidenceUrl && <a className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline" href={item.evidenceUrl} target="_blank" rel="noreferrer">Ver evidencia <ExternalLink className="h-3 w-3" /></a>}
            </div>
          ))}
        </CardContent></Card>
      </div>
      <InventoryAssetEditDialog open={editOpen} onOpenChange={setEditOpen} asset={asset} />
    </div>
  );
};

const InfoCard = ({ label, value }: { label: string; value: string }) => <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 font-semibold">{value}</p></CardContent></Card>;
const Info = ({ label, value }: { label: string; value: string }) => <div><p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 font-medium">{value}</p></div>;

export default InventoryAssetDetailPage;
