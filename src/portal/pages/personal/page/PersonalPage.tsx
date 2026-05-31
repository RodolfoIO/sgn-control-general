import { CreatePositionForm } from "../components/CreatePositionForm"
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useJobPositionsQuery } from "@/queries/useJobPositionsQuery";

const PersonalPage = () => {
    const { data: facilities = [] } = useFacilitiesQuery();

    const { data: jobPositions = [] } = useJobPositionsQuery();
    
  return (
    <main className="min-h-screen">
      <div className="container mx-auto py-10 px-4">
        <CreatePositionForm instalaciones={facilities} puestos={jobPositions} />
      </div>
    </main>
  )
}

export default PersonalPage