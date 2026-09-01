import type { ReactNode } from "react";

import NoPermission from "@/components/NoPermission";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { useFacilities } from "@/hooks/useFacilities";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { canViewTravelRegionalSummary } from "../../gantt/helpers/facilityReportAccess";

interface TravelRegionalSummaryRouteProps {
  children: ReactNode;
}

const TravelRegionalSummaryRoute = ({
  children,
}: TravelRegionalSummaryRouteProps) => {
  const user = useAuthStore((state) => state.user);
  const { facilitiesData, isLoading } = useFacilities();
  const { canView } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.travelRegionalSummary,
    user,
  );

  if (isLoading) {
    return <Skeleton className="h-72 w-full" />;
  }

  if (!canView || !canViewTravelRegionalSummary(facilitiesData, user)) {
    return <NoPermission />;
  }

  return children;
};

export default TravelRegionalSummaryRoute;
