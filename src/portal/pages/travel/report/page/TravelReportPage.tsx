
import { useParams } from "react-router";
import TravelCommissionsList from "../components/TravelCommissionsList";
import { useGetTravelInformQuery } from "@/queries/travels/useTravelsQuery";
import { Skeleton } from "@/components/ui/skeleton";

const TravelReportPage = () => {
  const { id } = useParams();

  const { data: travelInfo, isLoading } = useGetTravelInformQuery(id);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!travelInfo) return <h1>No hay información</h1>;

  return <TravelCommissionsList inform={travelInfo} />;
};

export default TravelReportPage;
