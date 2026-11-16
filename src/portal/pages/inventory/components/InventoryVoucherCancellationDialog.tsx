import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { InventoryVoucher } from "@/interfaces/inventory/inventory.interface";
import { useCancelInventoryVoucherMutation } from "@/queries/inventory/useInventoryQuery";

interface InventoryVoucherCancellationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  voucher: InventoryVoucher;
}

export const InventoryVoucherCancellationDialog = ({
  open,
  onOpenChange,
  voucher,
}: InventoryVoucherCancellationDialogProps) => {
  const [reason, setReason] = useState("");
  const cancelVoucher = useCancelInventoryVoucherMutation();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedReason = reason.trim();
    if (!trimmedReason) return;

    try {
      await cancelVoucher.mutateAsync({ id: voucher.id, reason: trimmedReason });
      toast.success("Vale anulado");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo anular el vale");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Anular vale {voucher.correlation}</DialogTitle>
          <DialogDescription>
            La anulación quedará registrada con su usuario y el motivo indicado. Si no existe otro traslado vigente posterior, los bienes volverán al responsable y la instalación de origen del vale.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="voucher-cancellation-reason">
              Motivo de anulación <span aria-hidden="true">*</span>
            </label>
            <Textarea
              id="voucher-cancellation-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={2000}
              rows={4}
              required
              aria-required="true"
              placeholder="Explique por qué se anula este vale"
            />
            <p className="text-xs text-muted-foreground">Máximo 2000 caracteres.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={cancelVoucher.isPending}>
              Volver
            </Button>
            <Button type="submit" variant="destructive" disabled={!reason.trim() || cancelVoucher.isPending}>
              {cancelVoucher.isPending ? "Anulando..." : "Confirmar anulación"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
