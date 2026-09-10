import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inventoryDocumentationSchema, type InventoryDocumentationFormValues } from "@/features/inventory/schemas";
import type { InventoryVoucher } from "@/interfaces/inventory/inventory.interface";
import { useCloseInventoryVoucherMutation, useUpdateInventoryVoucherDocumentationMutation } from "@/queries/inventory/useInventoryQuery";

interface VoucherDocumentationDialogProps {
  voucher?: InventoryVoucher;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const VoucherDocumentationDialog = ({ voucher, open, onOpenChange }: VoucherDocumentationDialogProps) => {
  const updateDocumentation = useUpdateInventoryVoucherDocumentationMutation();
  const closeVoucher = useCloseInventoryVoucherMutation();
  const form = useForm<InventoryDocumentationFormValues>({
    resolver: zodResolver(inventoryDocumentationSchema),
    defaultValues: { digitalSentDate: "", physicalReceiptDate: "", inventoryDeliveryDate: "", documentUrl: "" },
  });

  useEffect(() => {
    if (!voucher) return;
    form.reset({
      digitalSentDate: voucher.digitalSentDate ?? "",
      physicalReceiptDate: voucher.physicalReceiptDate ?? "",
      inventoryDeliveryDate: voucher.inventoryDeliveryDate ?? "",
      documentUrl: voucher.documentUrl ?? "",
    });
  }, [form, voucher]);

  const persist = async (values: InventoryDocumentationFormValues) => {
    if (!voucher) return;
    await updateDocumentation.mutateAsync({
      voucherId: voucher.id,
      digitalSentDate: values.digitalSentDate || null,
      physicalReceiptDate: values.physicalReceiptDate || null,
      inventoryDeliveryDate: values.inventoryDeliveryDate || null,
      documentUrl: values.documentUrl || null,
    });
  };

  const onSave = async (values: InventoryDocumentationFormValues) => {
    try {
      await persist(values);
      toast.success("Seguimiento documental actualizado");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar el vale");
    }
  };

  const onCloseVoucher = form.handleSubmit(async (values) => {
    if (!voucher) return;
    if (!values.digitalSentDate || !values.physicalReceiptDate || !values.inventoryDeliveryDate || !values.documentUrl) {
      toast.error("Complete los tres hitos y el enlace antes de cerrar");
      return;
    }
    try {
      await persist(values);
      await closeVoucher.mutateAsync(voucher.id);
      toast.success("Vale cerrado");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo cerrar el vale");
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Documentación de {voucher?.correlation}</DialogTitle><DialogDescription>Registra los hitos en orden y el enlace final de OneDrive o SharePoint.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSave)}>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Envío digital" error={form.formState.errors.digitalSentDate?.message}><Input type="date" {...form.register("digitalSentDate")} /></Field>
            <Field label="Recepción física" error={form.formState.errors.physicalReceiptDate?.message}><Input type="date" {...form.register("physicalReceiptDate")} /></Field>
            <Field label="Entrega a Inventario" error={form.formState.errors.inventoryDeliveryDate?.message}><Input type="date" {...form.register("inventoryDeliveryDate")} /></Field>
          </div>
          <Field label="Enlace documental" error={form.formState.errors.documentUrl?.message}><Input type="url" placeholder="https://..." {...form.register("documentUrl")} /></Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="submit" variant="outline" disabled={updateDocumentation.isPending}>Guardar avance</Button>
            <Button type="button" onClick={() => void onCloseVoucher()} disabled={closeVoucher.isPending || updateDocumentation.isPending}>Guardar y cerrar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => <div className="space-y-1.5"><Label>{label}</Label>{children}{error && <p className="text-xs text-destructive">{error}</p>}</div>;
