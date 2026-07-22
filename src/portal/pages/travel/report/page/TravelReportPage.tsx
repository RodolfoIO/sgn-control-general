
import { useParams } from "react-router";
import TravelCommissionsList from "../components/TravelCommissionsList";
import { useGetTravelInformsQuery } from "@/queries/travels/useTravelsQuery";
import { LoaderModal } from "@/components/loader";

const TravelReportPage = () => {
  const { id } = useParams();

  const { data, isLoading } = useGetTravelInformsQuery();

  const travelInfo = data?.find(inform=>inform.id===id)

  if (!travelInfo) return <h1>No hay información</h1>;

  return <div>
    <TravelCommissionsList commission={travelInfo} />
    <LoaderModal open={isLoading} />
  </div>;
};

export default TravelReportPage;
