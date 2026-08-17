import { useState } from "react";

import { useNewReport } from "./NewReportDialog/hooks/useNewReport";

import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Plus, SendHorizonalIcon } from "lucide-react";

import TravelCommissionCard from "./TravelCommissionCard";
import ViaticoCard from "./NewReportDialog/components/ViaticoCard";
import FacilitySelectorDialog from "./NewReportDialog/components/FacilitySelectorDialog";

import type { TravelInform } from "@/interfaces/travels/travelInforms.interface";
import { LoaderModal } from "@/components/loader";
import {
  useConfirmTravelInformMutation,
} from "@/queries/travels/useTravelsQuery";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  inform: TravelInform;
}

export default function TravelCommissionsList({ inform }: Props) {
  const { filteredFacilities, isLoading: isFilteredFacilitiesLoading } =
    useNewReport(Number(inform.anio));
  const [openFacilityDialog, setOpenFacilityDialog] = useState(false);
  const [openConfirmDialog, setOpenConfirmDialog] = useState(false);
  const { mutateAsync: confirmInform, isPending: isConfirming } =
    useConfirmTravelInformMutation();
  const facilities = inform.informe_instalacion ?? [];
  const selectedFacilities = facilities.map((facility) => facility.instalacion_id);

  const viatico = {
    correlativo: inform.viatico_id,
    fechaInicio: inform.fecha_inicio,
    fechaFin: inform.fecha_fin,
    destino: inform.destino,
    justificacion: inform.justificacion,
  };

  const handleConfirm = async () => {
    try {
      await confirmInform(inform.id);
      toast("Informe enviado para autorización correctamente");
      setOpenConfirmDialog(false);
    } catch (error) {
      console.error("Error al enviar el informe:", error);
      toast.error("No fue posible enviar el informe");
    }
  };

  return (
    <>
      <Label className="text-lg">Visita</Label>
      <ViaticoCard viatico={viatico!} />
      {!inform.es_confirmado && (
        
      <Button
        className="w-full mb-4"
        onClick={() => setOpenFacilityDialog(true)}
      >
        <Plus />
        Agregar instalacion
      </Button>
      )}


      {facilities.map((f) => (
        <TravelCommissionCard key={f.id} inform={f} es_confirmado={inform.es_confirmado} />
      ))}
      {!inform.es_confirmado && (
        <Button
          className="w-full"
          onClick={() => setOpenConfirmDialog(true)}
        >
          Enviar
          <SendHorizonalIcon />
        </Button>
      )}
      <FacilitySelectorDialog
        travelInformId={inform.id}
        facilities={filteredFacilities}
        selectedFacilities={selectedFacilities}
        open={openFacilityDialog}
        setOpen={setOpenFacilityDialog}
        fecha_inicio={viatico?.fechaInicio}
        fecha_fin={viatico?.fechaFin}
      />
      <LoaderModal open={isFilteredFacilitiesLoading} />
      <Dialog open={openConfirmDialog} onOpenChange={setOpenConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Enviar informe para autorización?</DialogTitle>
            <DialogDescription>
              Al enviarlo, el informe quedará confirmado y ya no podrá editar
              ni eliminar sus reportes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenConfirmDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleConfirm} disabled={isConfirming}>
              {isConfirming ? "Enviando..." : "Enviar y autorizar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
