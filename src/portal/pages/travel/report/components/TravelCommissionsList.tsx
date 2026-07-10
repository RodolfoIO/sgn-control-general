import type { TravelComissions } from "@/interfaces/travelComissions.interface";
import TravelCommissionCard from "./TravelCommissionCard";

interface Props {
  commission: TravelComissions;
}

export default function TravelCommissionsList({
  commission,
}: Props) {
  if (!commission) {
    return <h2>No existen comisiones.</h2>;
  }

  return (
    <>
      
        <TravelCommissionCard
          key={commission.id}
          commission={commission}
        />
      
    </>
  );
}