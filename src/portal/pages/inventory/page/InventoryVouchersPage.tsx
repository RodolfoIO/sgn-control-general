import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ExternalLink, Eye, FileCheck2, Pencil, Plus, Printer, Search, Send, XCircle } from "lucide-react";
import { Link } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { getInventoryFacilitiesInScope } from "@/features/inventory/facilityScope";
import { formatInventoryDate, voucherStatusClass, voucherStatusLabel } from "@/features/inventory/format";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type { InventoryVoucher, InventoryVoucherStatus } from "@/interfaces/inventory/inventory.interface";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { inventoryKeys, useInventoryVoucherYearsQuery, useInventoryVouchersQuery } from "@/queries/inventory/useInventoryQuery";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth.store";
import { InventoryEmptyState, InventoryErrorState, InventoryLoadingState } from "../components/InventoryPageState";
import { InventoryVoucherDialog } from "../components/InventoryVoucherDialog";
import { InventoryVoucherDetailsDialog } from "../components/InventoryVoucherDetailsDialog";
import { InventoryVoucherCancellationDialog } from "../components/InventoryVoucherCancellationDialog";
import { VoucherDocumentationDialog } from "../components/VoucherDocumentationDialog";
import { VoucherEmailDialog } from "../components/VoucherEmailDialog";

const PAGE_SIZE = 20;

const voucherStatusOptions: Array<{ value: InventoryVoucherStatus; label: string }> = [
  { value: "borrador", label: "Borrador" },
  { value: "trasladado", label: "Trasladado" },
  { value: "recibido_sgn", label: "Recibido SGN" },
  { value: "entregado_inventarios", label: "Entregado Inventarios" },
  { value: "cerrado", label: "Cerrado" },
  { value: "anulado", label: "Anulado" },
];

const VoucherAction = ({ label, children }: { label: string; children: ReactNode }) => <Tooltip><TooltipTrigger asChild>{children}</TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;

const InventoryVouchersPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canEdit, canDelete } = useGetPermissionsByPage(PAGE_PERMISSIONS.inventoryVouchers, user);
  const [page, setPage] = useState(1);
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedFacilityId, setSelectedFacilityId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [draftTerm, setDraftTerm] = useState("");
  const [term, setTerm] = useState("");
  const filters = useMemo(() => ({
    year: selectedYear ? Number(selectedYear) : undefined,
    facilityId: selectedFacilityId || undefined,
    status: selectedStatus as InventoryVoucherStatus | undefined,
    term: term || undefined,
  }), [selectedFacilityId, selectedStatus, selectedYear, term]);
  const vouchersQuery = useInventoryVouchersQuery(page, PAGE_SIZE, filters);
  const voucherYearsQuery = useInventoryVoucherYearsQuery();
  const facilitiesQuery = useFacilitiesQuery();
  const facilities = useMemo(
    () => getInventoryFacilitiesInScope(facilitiesQuery.data ?? [], user),
    [facilitiesQuery.data, user],
  );
  const queryClient = useQueryClient();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [documenting, setDocumenting] = useState<InventoryVoucher>();
  const [viewing, setViewing] = useState<InventoryVoucher>();
  const [emailing, setEmailing] = useState<InventoryVoucher>();
  const [cancelling, setCancelling] = useState<InventoryVoucher>();
  const totalPages = Math.max(
    1,
    Math.ceil((vouchersQuery.data?.total ?? 0) / PAGE_SIZE),
  );

  const openNew = () => { setEditingId(undefined); setEditorOpen(true); };
  const openEdit = (id: string) => { setEditingId(id); setEditorOpen(true); };
  const submitSearch = () => { setTerm(draftTerm); setPage(1); };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-xl font-semibold">Vales de inventario</h2><p className="text-sm text-muted-foreground">Controla borradores, traslados confirmados y seguimiento documental.</p></div>
        {canEdit && <Button type="button" onClick={openNew}><Plus className="h-4 w-4" /> Nuevo vale</Button>}
      </div>
      <Card><CardContent className="p-4"><form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_11rem_minmax(14rem,1fr)_10rem]" onSubmit={(event) => { event.preventDefault(); submitSearch(); }}>
        <div className="space-y-1.5"><label className="text-sm font-medium" htmlFor="voucher-search">Buscar</label><div className="flex gap-2"><Input id="voucher-search" value={draftTerm} onChange={(event) => setDraftTerm(event.target.value)} placeholder="Número de vale o de inventario" /><Button type="submit"><Search className="h-4 w-4" /> Buscar</Button></div></div>
        <div className="space-y-1.5"><label className="text-sm font-medium" htmlFor="voucher-year">Año</label><select id="voucher-year" className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={selectedYear} onChange={(event) => { setSelectedYear(event.target.value); setPage(1); }}><option value="">Todos los años</option>{voucherYearsQuery.data?.map((year) => <option key={year} value={year}>{year}</option>)}</select></div>
        <div className="space-y-1.5"><label className="text-sm font-medium" htmlFor="voucher-facility">Instalación</label><select id="voucher-facility" className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={selectedFacilityId} onChange={(event) => { setSelectedFacilityId(event.target.value); setPage(1); }}><option value="">Todas las instalaciones</option>{facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.nombre_instalacion}</option>)}</select></div>
        <div className="space-y-1.5"><label className="text-sm font-medium" htmlFor="voucher-status">Estado</label><select id="voucher-status" className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={selectedStatus} onChange={(event) => { setSelectedStatus(event.target.value); setPage(1); }}><option value="">Todos los estados</option>{voucherStatusOptions.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select></div>
      </form></CardContent></Card>
      {vouchersQuery.isLoading ? <InventoryLoadingState /> : vouchersQuery.isError ? <InventoryErrorState onRetry={() => void vouchersQuery.refetch()} /> : vouchersQuery.data?.items.length === 0 ? <InventoryEmptyState message="Aún no hay vales de inventario." /> : (
        <Card><CardContent className="overflow-x-auto p-0"><table className="w-full min-w-[1180px] text-sm"><thead><tr className="border-b bg-muted/40 text-left text-muted-foreground">
          <th className="p-3 font-medium">Correlativo</th><th className="p-3 font-medium">Emisor</th><th className="p-3 font-medium">Receptor</th><th className="p-3 font-medium">Bienes</th><th className="p-3 font-medium">Traslado</th><th className="p-3 font-medium">Entrega a Inventario</th><th className="p-3 font-medium">Documentación</th><th className="p-3 font-medium">Estado</th><th className="p-3 text-right font-medium">Acciones</th>
        </tr></thead><tbody>{vouchersQuery.data?.items.map((voucher) => {
          const documentationCount = [voucher.transferDate, voucher.physicalReceiptDate, voucher.inventoryDeliveryDate, voucher.documentUrl].filter(Boolean).length;
          return <tr key={voucher.id} className="group border-b last:border-0"><td className="p-3 font-medium">{voucher.correlation}</td><td className="p-3"><p className="font-medium">{voucher.sourceResponsibleName}</p><p className="text-xs text-muted-foreground">{voucher.sourceFacilityName}</p></td><td className="p-3"><p className="font-medium">{voucher.destinationResponsibleName}</p><p className="text-xs text-muted-foreground">{voucher.destinationFacilityName}</p></td><td className="p-3">{voucher.assetCount}</td><td className="p-3">{voucher.transferDate ? formatInventoryDate(voucher.transferDate) : "Pendiente"}</td><td className="p-3">{voucher.inventoryDeliveryDate ? formatInventoryDate(voucher.inventoryDeliveryDate) : "—"}</td><td className="p-3">{documentationCount}/4</td><td className="p-3"><Badge className={voucherStatusClass[voucher.status]}>{voucherStatusLabel[voucher.status]}</Badge></td><td className="p-3"><div className="flex justify-end gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
            <VoucherAction label="Seguimiento"><Button type="button" size="icon" variant="ghost" aria-label="Ver seguimiento del vale" onClick={() => setViewing(voucher)}><Eye className="h-4 w-4" /></Button></VoucherAction>
            {canEdit && voucher.status === "borrador" && <VoucherAction label="Editar"><Button type="button" size="icon" variant="ghost" aria-label="Editar borrador" onClick={() => openEdit(voucher.id)}><Pencil className="h-4 w-4" /></Button></VoucherAction>}
            {canEdit && (voucher.status === "borrador" || voucher.status === "trasladado") && <VoucherAction label={voucher.status === "trasladado" ? "Reenviar" : "Enviar"}><Button type="button" size="icon" variant="ghost" aria-label={voucher.status === "trasladado" ? "Reenviar vale por correo" : "Enviar vale por correo"} onClick={() => setEmailing(voucher)}><Send className="h-4 w-4" /></Button></VoucherAction>}
            {canDelete && voucher.status !== "anulado" && <VoucherAction label="Anular"><Button type="button" size="icon" variant="ghost" aria-label={`Anular vale ${voucher.correlation}`} onClick={() => setCancelling(voucher)}><XCircle className="h-4 w-4" /></Button></VoucherAction>}
            {canEdit && ["trasladado", "recibido_sgn", "entregado_inventarios"].includes(voucher.status) && <VoucherAction label="Documentar"><Button type="button" size="icon" variant="ghost" aria-label="Actualizar documentación" onClick={() => setDocumenting(voucher)}><FileCheck2 className="h-4 w-4" /></Button></VoucherAction>}
            {voucher.documentUrl && <VoucherAction label="Evidencia"><Button asChild type="button" size="icon" variant="ghost"><a href={voucher.documentUrl} target="_blank" rel="noreferrer" aria-label="Abrir documento de evidencia"><ExternalLink className="h-4 w-4" /></a></Button></VoucherAction>}
            {(voucher.status === "borrador" || voucher.transferDate) && <VoucherAction label="PDF"><Button asChild type="button" size="icon" variant="ghost" aria-label="Ver o imprimir PDF"><Link to={`/home/inventario/vales/${voucher.id}/imprimir`}><Printer className="h-4 w-4" /></Link></Button></VoucherAction>}
          </div></td></tr>;
        })}</tbody></table></CardContent></Card>
      )}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{vouchersQuery.data?.total ?? 0} vales</span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Anterior</Button>
          <span>Página {page} de {totalPages}</span>
          <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Siguiente</Button>
        </div>
      </div>
      {editorOpen && <InventoryVoucherDialog open={editorOpen} onOpenChange={setEditorOpen} voucherId={editingId} />}
      {documenting && <VoucherDocumentationDialog key={documenting.id} open={Boolean(documenting)} onOpenChange={(open) => { if (!open) setDocumenting(undefined); }} voucher={documenting} />}
      {viewing && <InventoryVoucherDetailsDialog key={viewing.id} open={Boolean(viewing)} onOpenChange={(open) => { if (!open) setViewing(undefined); }} voucher={viewing} />}
      {cancelling && <InventoryVoucherCancellationDialog key={cancelling.id} open={Boolean(cancelling)} onOpenChange={(open) => { if (!open) setCancelling(undefined); }} voucher={cancelling} />}
      {emailing && <VoucherEmailDialog key={emailing.id} open={Boolean(emailing)} voucher={emailing} onOpenChange={(open) => { if (!open) setEmailing(undefined); }} onSent={() => { toast.success(emailing.status === "trasladado" ? "Vale reenviado por correo" : "Vale enviado y traslado registrado"); void queryClient.invalidateQueries({ queryKey: inventoryKeys.all }); }} />}
    </div>
  );
};

export default InventoryVouchersPage;
