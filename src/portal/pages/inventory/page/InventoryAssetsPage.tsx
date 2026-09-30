import { useState } from "react";
import { Link } from "react-router";
import { ListFilter, PackagePlus, Pencil, Search, Settings2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { InventoryAsset } from "@/interfaces/inventory/inventory.interface";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import {
  formatInventoryCurrency,
  formatInventoryDate,
} from "@/features/inventory/format";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useInventorySearchQuery } from "@/queries/inventory/useInventoryQuery";
import { useAuthStore } from "@/store/auth.store";
import { BulkAssetsDialog } from "../components/BulkAssetsDialog";
import { InventoryAssetEditDialog } from "../components/InventoryAssetEditDialog";
import { InventoryAssetDrafts } from "../components/InventoryAssetDrafts";
import {
  InventoryEmptyState,
  InventoryErrorState,
  InventoryLoadingState,
} from "../components/InventoryPageState";
import { InventoryTypesDialog } from "../components/InventoryTypesDialog";

const PAGE_SIZE = 20;

const InventoryAssetsPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canEdit, canDelete } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.inventoryAssets,
    user,
  );
  const [draftTerm, setDraftTerm] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [hasNoResponsible, setHasNoResponsible] = useState(false);
  const [editingAsset, setEditingAsset] = useState<InventoryAsset | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [draftId, setDraftId] = useState<string>();
  const [activeView, setActiveView] = useState("assets");
  const [typesOpen, setTypesOpen] = useState(false);
  const searchQuery = useInventorySearchQuery(term, page, PAGE_SIZE, hasNoResponsible);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(1);
    setTerm(draftTerm.trim());
  };

  const totalPages = Math.max(
    1,
    Math.ceil((searchQuery.data?.total ?? 0) / PAGE_SIZE),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Bienes inventariables</h2>
          <p className="text-sm text-muted-foreground">Busca por inventario, serie, descripción, marca, modelo, tipo, responsable, instalación, requisición o vale de compra.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(canEdit || canDelete) && (
            <Button type="button" variant="outline" onClick={() => setTypesOpen(true)}>
              <Settings2 className="h-4 w-4" /> Tipos
            </Button>
          )}
          {canEdit && (
            <Button type="button" onClick={() => { setDraftId(undefined); setBatchOpen(true); }}>
              <PackagePlus className="h-4 w-4" /> Ingresar bienes
            </Button>
          )}
        </div>
      </div>

      {canEdit && (
        <Tabs value={activeView} onValueChange={setActiveView}>
          <TabsList className="w-full">
            <TabsTrigger value="assets">Bienes confirmados</TabsTrigger>
            <TabsTrigger value="drafts">Borradores de alta</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {activeView === "assets" || !canEdit ? (
      <>
      <form className="flex gap-2" onSubmit={submitSearch}>
        <Input value={draftTerm} onChange={(event) => setDraftTerm(event.target.value)} placeholder="Buscar en todo el inventario" aria-label="Buscar bienes" />
        <Button type="submit"><Search className="h-4 w-4" /> Buscar</Button>
      </form>
      <label className="flex w-fit items-center gap-2 text-sm">
        <Checkbox checked={hasNoResponsible} onCheckedChange={(checked) => { setHasNoResponsible(checked === true); setPage(1); }} />
        Sin responsable
      </label>

      {searchQuery.isLoading ? (
        <InventoryLoadingState />
      ) : searchQuery.isError ? (
        <InventoryErrorState onRetry={() => void searchQuery.refetch()} />
      ) : searchQuery.data?.items.length === 0 ? (
        <InventoryEmptyState message="No se encontraron bienes con estos criterios." />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-225 text-sm">
              <thead><tr className="border-b bg-muted/40 text-left text-muted-foreground">
                <th className="p-3 font-medium">Inventario</th>
                <th className="p-3 font-medium">Descripción</th>
                <th className="p-3 font-medium">Tipo</th>
                <th className="p-3 font-medium">Responsable</th>
                <th className="p-3 font-medium">Instalación</th>
                <th className="p-3 text-right font-medium">Valor</th>
                <th className="p-3 font-medium">Último traslado</th>
                {canEdit && <th className="p-3 font-medium">Acciones</th>}
              </tr></thead>
              <tbody>
                {searchQuery.data?.items.map((asset) => (
                  <tr key={asset.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="p-3 font-medium"><Link className="text-primary hover:underline" to={`/home/inventario/bienes/${asset.id}`}>{asset.inventoryNumber ?? "Sin número"}</Link></td>
                    <td className="max-w-72 p-3"><p className="truncate">{asset.description}</p><p className="text-xs text-muted-foreground">Marca/modelo: {asset.brand || "—"} / {asset.model || "—"}</p><p className="text-xs text-muted-foreground">Serie: {asset.serialNumber || "—"}</p></td>
                    <td className="p-3">{asset.assetType}</td>
                    <td className="p-3">{asset.responsibleName ?? "Sin responsable"}</td>
                    <td className="p-3">{asset.facilityName ?? "Sin instalación"}</td>
                    <td className="p-3 text-right">{formatInventoryCurrency(asset.value)}</td>
                    <td className="p-3">{formatInventoryDate(asset.lastTransferDate)}</td>
                    {canEdit && <td className="p-3"><Button type="button" variant="ghost" size="icon" aria-label="Editar bien" onClick={() => setEditingAsset(asset)}><Pencil className="h-4 w-4" /></Button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground"><ListFilter className="mr-1 inline h-4 w-4" />{searchQuery.data?.total ?? 0} resultados</span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Anterior</Button>
          <span>Página {page} de {totalPages}</span>
          <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Siguiente</Button>
        </div>
      </div>

      </>
      ) : (
        <InventoryAssetDrafts onEdit={(id) => { setDraftId(id); setBatchOpen(true); }} />
      )}

      <BulkAssetsDialog
        open={batchOpen}
        draftId={draftId}
        onOpenChange={(open) => {
          setBatchOpen(open);
          if (!open) setDraftId(undefined);
        }}
      />
      <InventoryTypesDialog open={typesOpen} onOpenChange={setTypesOpen} canEdit={canEdit} canDelete={canDelete} />
      <InventoryAssetEditDialog open={Boolean(editingAsset)} onOpenChange={(open) => !open && setEditingAsset(null)} asset={editingAsset} />
    </div>
  );
};

export default InventoryAssetsPage;
