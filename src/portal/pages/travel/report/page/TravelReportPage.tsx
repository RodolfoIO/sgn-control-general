
import { useParams } from "react-router";
import TravelCommissionsList from "../components/TravelCommissionsList";
import { useGetTravelInformsQuery } from "@/queries/travels/useTravelsQuery";

const TravelReportPage = () => {
  const { id } = useParams();

  const { data: travelInfo } = useGetTravelInformsQuery(id);

  if (!travelInfo) return <h1>No hay información</h1>;

  return <div>
    <TravelCommissionsList commission={travelInfo[0]} />
  </div>;
};

export default TravelReportPage;
