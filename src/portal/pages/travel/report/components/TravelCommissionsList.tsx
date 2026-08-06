import { useState } from "react";

import { useNewReport } from "./NewReportDialog/hooks/useNewReport";

import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Plus, SendHorizonalIcon, SendIcon } from "lucide-react";

import TravelCommissionCard from "./TravelCommissionCard";
import ViaticoCard from "./NewReportDialog/components/ViaticoCard";
import FacilitySelectorDialog from "./NewReportDialog/components/FacilitySelectorDialog";

import type { TravelInform } from "@/interfaces/travels/travelInforms.interface";
import { LoaderModal } from "@/components/loader";
import {
  useGetTravelInformsFacilityQuery,
  useGetTravelInformsQuery,
} from "@/queries/travels/useTravelsQuery";
import { confirmTravelInform } from "@/api/travels/informs.api";

interface Props {
  inform: TravelInform;
}

export default function TravelCommissionsList({ inform }: Props) {
  const { filteredFacilities, isLoading: isFilteredFacilitiesLoading } =
    useNewReport(Number(inform.anio));
  const { data: travelsInformData, isLoading: isTravelsInformDataLoading } =
    useGetTravelInformsQuery();
  const {
    data: travelInformFacilityData,
    isLoading: isTravelInformFacilityDataLoading,
  } = useGetTravelInformsFacilityQuery(inform.id);
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [openFacilityDialog, setOpenFacilityDialog] = useState(false);

  const travelInformData = travelsInformData?.find((ti) => ti.id === inform.id);

  const viatico = {
    correlativo: travelInformData?.viatico_id,
    fechaInicio: travelInformData?.fecha_inicio,
    fechaFin: travelInformData?.fecha_fin,
    destino: travelInformData?.destino,
    justificacion: travelInformData?.justificacion,
  };

  return (
    <>
      <Label className="text-lg">Comision</Label>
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


      {travelInformFacilityData?.map((f) => (
        <TravelCommissionCard key={f.id} inform={f} es_confirmado={inform.es_confirmado} />
      ))}
      {!inform.es_confirmado && (
        <Button
          className="w-full"
          onClick={() => confirmTravelInform(inform.id)}
        >
          Enviar
          <SendHorizonalIcon />
        </Button>
      )}
      <FacilitySelectorDialog
        travelInformId={inform.id}
        facilities={filteredFacilities}
        selectedFacilities={selectedFacilities}
        setSelectedFacilities={setSelectedFacilities}
        open={openFacilityDialog}
        setOpen={setOpenFacilityDialog}
        fecha_inicio={viatico?.fechaInicio}
        fecha_fin={viatico?.fechaFin}
      />
      <LoaderModal
        open={
          isFilteredFacilitiesLoading ||
          isTravelsInformDataLoading ||
          isTravelInformFacilityDataLoading
        }
      />
    </>
  );
}
