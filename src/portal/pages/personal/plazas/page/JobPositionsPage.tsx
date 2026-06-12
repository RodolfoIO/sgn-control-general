import { CreatePositionForm } from "../components/CreatePositionForm"
import { useFacilitiesQuery } from "@/queries/useFacilitiesQuery";
import { useJobTitleQuery } from "@/queries/useJobTitleQuery";

const JobPositionsPage = () => {

    const { data: facilities = [] } = useFacilitiesQuery();
    console.log(facilities)

    const { data: jobTitles = [] } = useJobTitleQuery();
    
  return (
    <main className="min-h-screen">
      <div className="container mx-auto py-10 px-4">
        <CreatePositionForm instalaciones={facilities} puestos={jobTitles} />
      </div>
    </main>
  )
}

export default JobPositionsPage