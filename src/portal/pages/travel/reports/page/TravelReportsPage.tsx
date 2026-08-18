import { useMemo, useState } from "react";
import { TravelComissionsTable } from "../components/TravelComissionsTable";
import { Button } from "@/components/ui/button";
import NewTravelInformDialog from "../../report/components/NewReportDialog/NewReportDialog";
import { useGetTravelInformsQuery } from "@/queries/travels/useTravelsQuery";
import { useAuthStore } from "@/store/auth.store";
import { Skeleton } from "@/components/ui/skeleton";
import { useFacilities } from "@/hooks/useFacilities";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type ReportFilter = "all" | "mine";

const TravelReportsPage = () => {
  const {user} = useAuthStore();
  const [reportFilter, setReportFilter] = useState<ReportFilter>("all");
  const [openNewTravelInformDialog, setOpenNewTravelInformDialog] =
    useState(false);
  const { data: travelInformsData, isLoading: isTravelInformsLoading } =
    useGetTravelInformsQuery();
  const { facilitiesData, isLoading: isFacilitiesLoading } = useFacilities();

  const ownFacilities = useMemo(() => {
    const facilitiesInCharge = facilitiesData.filter(
      (facility) => facility.director_colaborador_id === user?.colaborador_id,
    );

    return facilitiesInCharge.length > 0 ? facilitiesInCharge : facilitiesData;
  }, [facilitiesData, user?.colaborador_id]);

  const ownFacilityIds = useMemo(
    () => new Set(ownFacilities.map((facility) => facility.id)),
    [ownFacilities],
  );

  const ownReports = useMemo(
    () =>
      (travelInformsData ?? []).filter(
        (inform) => inform.colaborador_id === user?.colaborador_id,
      ),
    [travelInformsData, user?.colaborador_id],
  );

  const availableReports = useMemo(
    () =>
      (travelInformsData ?? []).filter((inform) => {
        const isOwn = inform.colaborador_id === user?.colaborador_id;
        const includesFacilityInCharge = inform.informe_instalacion?.some(
          (facility) => ownFacilityIds.has(facility.instalacion_id),
        );

        return isOwn || (inform.es_confirmado && includesFacilityInCharge);
      }),
    [ownFacilityIds, travelInformsData, user?.colaborador_id],
  );

  const reportsToDisplay =
    reportFilter === "mine" ? ownReports : availableReports;
  const viaticosWithInform = ownReports.map((inform) => inform.viatico_id);
  return (
    <div className="w-full min-w-0 max-w-full space-y-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-xl">Listado de informes de visita</h1>
        <Button
          className="p-6"
          onClick={() => setOpenNewTravelInformDialog(true)}
        >
          Agregar nuevo
        </Button>
      </div>
      <Tabs
        className="w-full min-w-0"
        value={reportFilter}
        onValueChange={(value) => setReportFilter(value as ReportFilter)}
      >
        <TabsList className="w-full">
          <TabsTrigger value="all">Todos los informes</TabsTrigger>
          <TabsTrigger value="mine">Mis informes</TabsTrigger>
        </TabsList>
      </Tabs>
      {isTravelInformsLoading || isFacilitiesLoading ? (
        <div className="space-y-2 rounded-md border p-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (
        <TravelComissionsTable data={reportsToDisplay} />
      )}
      <NewTravelInformDialog
        open={openNewTravelInformDialog}
        setOpen={setOpenNewTravelInformDialog}
        notToShowViaticos={viaticosWithInform}
      />
    </div>
  );
};

export default TravelReportsPage;
