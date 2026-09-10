import { ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatInventoryDate } from "@/features/inventory/format";
import type { InventoryVoucher } from "@/interfaces/inventory/inventory.interface";

interface InventoryVoucherDetailsDialogProps {
  voucher?: InventoryVoucher;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const InventoryVoucherDetailsDialog = ({
  voucher,
  open,
  onOpenChange,
}: InventoryVoucherDetailsDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle>Seguimiento documental de {voucher?.correlation}</DialogTitle>
        <DialogDescription>
          Consulta los hitos registrados para este vale.
        </DialogDescription>
      </DialogHeader>
      <dl className="divide-y rounded-md border text-sm">
        <Milestone label="Fecha de traslado" value={voucher?.transferDate} />
        <Milestone label="Recepción física" value={voucher?.physicalReceiptDate} />
        <Milestone
          label="Entrega a Inventario"
          value={voucher?.inventoryDeliveryDate}
        />
      </dl>
      {voucher?.documentUrl && (
        <Button asChild type="button" variant="outline" className="w-full">
          <a
            href={voucher.documentUrl}
            target="_blank"
            rel="noreferrer"
          >
            Abrir documento de evidencia <ExternalLink className="h-4 w-4" />
          </a>
        </Button>
      )}
    </DialogContent>
  </Dialog>
);

const Milestone = ({ label, value }: { label: string; value?: string | null }) => (
  <div className="flex items-center justify-between gap-4 p-3">
    <dt className="font-medium">{label}</dt>
    <dd className={value ? undefined : "text-muted-foreground"}>
      {value ? formatInventoryDate(value) : "Pendiente"}
    </dd>
  </div>
);
