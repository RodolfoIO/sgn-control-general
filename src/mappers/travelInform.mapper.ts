import type { TravelComissions } from "@/interfaces/travelComissions.interface";
import type { TravelInforms } from "@/interfaces/travels/travelInforms.interface";
import { useCollaboratorsQuery } from "@/queries/personal/useCollaboratorQuery";
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";

export const travelInformMapper = (data: TravelInforms[]):TravelComissions[] => {
    const {data: facilitiesData} = useFacilitiesQuery();
    const {data: collaboratorsData} = useCollaboratorsQuery()
    const travelInformData = data.map((inform)=>{
        return {
            id: inform.id,
            viatico_id: inform.viatico_id,
            anio: inform.anio,
            instalacion_id: "",
            instalacion_nombre: "",
            colaborador_id: inform.colaborador_id,
            colaborador_nombre: collaboratorsData?.find(c=>c.id===inform.colaborador_id)?.nombres || "",
            fecha_comision:new Date(),
            actividades: [],
        }
    })
    console.log(travelInformData)
    return travelInformData;
}