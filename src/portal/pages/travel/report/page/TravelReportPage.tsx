import { viaticosData } from "@/portal/pages/travel/reports/page/TravelReportsPage";

import { useParams } from "react-router";
import TravelCommissionsList from "../components/TravelCommissionsList";

const TravelReportPage = () => {
  const { id } = useParams();

  const travelInfo = viaticosData.find((travel) => travel.id === id);

  if (!travelInfo) {
    return <h1>No hay información</h1>;
  }

  return <div>
    <TravelCommissionsList commission={travelInfo} />
  </div>;
};

export default TravelReportPage;
