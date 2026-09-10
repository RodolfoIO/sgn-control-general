import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inventoryDocumentationSchema, type InventoryDocumentationFormValues } from "@/features/inventory/schemas";
import type { InventoryVoucher, InventoryVoucherDocumentationMilestone } from "@/interfaces/inventory/inventory.interface";
import { useCloseInventoryVoucherMutation, useUpdateInventoryVoucherDocumentationMutation } from "@/queries/inventory/useInventoryQuery";

interface VoucherDocumentationDialogProps { voucher?: InventoryVoucher; open: boolean; onOpenChange: (open: boolean) => void; }

export const VoucherDocumentationDialog = ({ voucher, open, onOpenChange }: VoucherDocumentationDialogProps) => {
  const updateDocumentation = useUpdateInventoryVoucherDocumentationMutation();
  const closeVoucher = useCloseInventoryVoucherMutation();
  const initialValues = { physicalReceiptDate: voucher?.physicalReceiptDate ?? "", inventoryDeliveryDate: voucher?.inventoryDeliveryDate ?? "", documentUrl: voucher?.documentUrl ?? "" };
  const [saved, setSaved] = useState(initialValues);
  const form = useForm<InventoryDocumentationFormValues>({ resolver: zodResolver(inventoryDocumentationSchema), defaultValues: initialValues });
  const save = async (milestone: InventoryVoucherDocumentationMilestone) => {
    if (!voucher) return;
    const field = milestone === "recepcion_fisica" ? "physicalReceiptDate" : milestone === "entrega_inventario" ? "inventoryDeliveryDate" : "documentUrl";
    if (!(await form.trigger(field))) return;
    const values = form.getValues();
    const date = milestone === "recepcion_fisica" ? values.physicalReceiptDate : milestone === "entrega_inventario" ? values.inventoryDeliveryDate : undefined;
    const documentUrl = milestone === "enlace_documental" ? values.documentUrl : undefined;
    if (!date && !documentUrl) { toast.error("Ingrese el valor del hito antes de guardar"); return; }
    if (date && voucher.transferDate && date < voucher.transferDate) { toast.error("La fecha no puede ser anterior al traslado"); return; }
    try { await updateDocumentation.mutateAsync({ voucherId: voucher.id, milestone, date, documentUrl }); setSaved((current) => milestone === "recepcion_fisica" ? { ...current, physicalReceiptDate: date ?? current.physicalReceiptDate } : milestone === "entrega_inventario" ? { ...current, inventoryDeliveryDate: date ?? current.inventoryDeliveryDate } : { ...current, documentUrl: documentUrl ?? current.documentUrl }); toast.success("Hito actualizado"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo actualizar el vale"); }
  };
  const complete = Boolean(voucher?.transferDate && saved.physicalReceiptDate && saved.inventoryDeliveryDate && saved.documentUrl);
  const close = async () => { if (!voucher || !complete) return; try { await closeVoucher.mutateAsync(voucher.id); toast.success("Vale cerrado"); onOpenChange(false); } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo cerrar el vale"); } };
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>Seguimiento de {voucher?.correlation}</DialogTitle><DialogDescription>El traslado también registra el envío digital. Guarda cada hito por separado.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
    <p className="rounded-md bg-muted p-3 text-sm">Traslado y envío digital: {voucher?.transferDate ?? "Pendiente"}</p>
    <Field label="Recepción física" error={form.formState.errors.physicalReceiptDate?.message}><div className="flex gap-2"><Input type="date" disabled={!voucher?.transferDate} {...form.register("physicalReceiptDate")} /><Button type="button" variant="outline" disabled={!voucher?.transferDate || updateDocumentation.isPending} onClick={() => void save("recepcion_fisica")}>Guardar</Button></div></Field>
    <Field label="Entrega a Inventario" error={form.formState.errors.inventoryDeliveryDate?.message}><div className="flex gap-2"><Input type="date" disabled={!saved.physicalReceiptDate} {...form.register("inventoryDeliveryDate")} /><Button type="button" variant="outline" disabled={!saved.physicalReceiptDate || updateDocumentation.isPending} onClick={() => void save("entrega_inventario")}>Guardar</Button></div></Field>
    <Field label="Enlace documental" error={form.formState.errors.documentUrl?.message}><div className="flex gap-2"><Input type="url" disabled={!saved.inventoryDeliveryDate} placeholder="https://..." {...form.register("documentUrl")} /><Button type="button" variant="outline" disabled={!saved.inventoryDeliveryDate || updateDocumentation.isPending} onClick={() => void save("enlace_documental")}>Guardar</Button></div></Field>
    <div className="flex justify-end"><Button type="button" disabled={!complete || closeVoucher.isPending} onClick={() => void close()}>Cerrar vale</Button></div>
  </form></DialogContent></Dialog>;
};

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => <div className="space-y-1.5"><Label>{label}</Label>{children}{error && <p className="text-sm text-destructive">{error}</p>}</div>;
