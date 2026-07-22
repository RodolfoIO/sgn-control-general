import { useState } from "react";

import { useNewReport } from "./NewReportDialog/hooks/useNewReport";

import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

import TravelCommissionCard from "./TravelCommissionCard";
import ViaticoCard from "./NewReportDialog/components/ViaticoCard";
import FacilitySelectorDialog from "./NewReportDialog/components/FacilitySelectorDialog";

import type { TravelInforms } from "@/interfaces/travels/travelInforms.interface";

interface Props {
  commission: TravelInforms;
}

export default function TravelCommissionsList({
  commission,
}: Props) {

  const {filteredFacilities, filteredViaticos} = useNewReport(Number(commission.anio))
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [openFacilityDialog, setOpenFacilityDialog] = useState(false);
  const viatico = filteredViaticos.find(v=>v.correlativo===commission.viatico_id)
  return (
    <>
    <Label className="text-lg">Comision</Label>
    <ViaticoCard viatico={viatico!} />
    
      <Button className="w-full mb-4" onClick={()=> setOpenFacilityDialog(true)}>
        <Plus/>
        Agregar instalacion
      </Button>

    {
      selectedFacilities?.map(f=>{
        const facility = filteredFacilities.find(ff=>ff.id===f);
        const facilityCommission = {
          id: facility?.id,
          viatico_id: viatico?.correlativo,
          anio: commission.anio,
          instalacion_id: facility?.id,
          instalacion_nombre: facility?.nombre_instalacion,
          colaborador_id: commission.colaborador_id,
          colaborador_nombre: "",
          fecha_comision: viatico?.fechaInicio,
        }
        return (
          <TravelCommissionCard key={f} commission={facilityCommission} />
        )
      })
    }
    
      <FacilitySelectorDialog
        travelInformId={commission.id}
        facilities={filteredFacilities}
        selectedFacilities={selectedFacilities}
        setSelectedFacilities={setSelectedFacilities}
        open={openFacilityDialog}
        setOpen={setOpenFacilityDialog}
        fecha_inicio={viatico?.fechaInicio}
        fecha_fin={viatico?.fechaFin}
      />
      
    </>
  );
}