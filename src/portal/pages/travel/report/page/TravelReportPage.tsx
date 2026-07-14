import { viaticosData } from "@/portal/pages/travel/reports/page/TravelReportsPage";

import { useParams } from "react-router";
import TravelCommissionsList from "../components/TravelCommissionsList";
import NewReportCard from "../components/NewReportCard";

const TravelReportPage = () => {
  const { id } = useParams();

  if (id === "new") return <NewReportCard />;

  const travelInfo = viaticosData.find((travel) => travel.id === id);

  if (!travelInfo) return <h1>No hay información</h1>;

  return <div>
    <TravelCommissionsList commission={travelInfo} />
  </div>;
};

export default TravelReportPage;
