import { useState } from "react";
import { TravelComissionsTable } from "../components/TravelComissionsTable";
import { Button } from "@/components/ui/button";
import NewTravelInformDialog from "../../report/components/NewReportDialog/NewReportDialog";
import { useGetTravelInformsQuery } from "@/queries/travels/useTravelsQuery";
import { LoaderModal } from "@/components/loader";
import { useAuthStore } from "@/store/auth.store";

const TravelReportsPage = () => {
  const {user} = useAuthStore();
  // const [search, setSearch] = useState("");
  const [openNewTravelInformDialog, setOpenNewTravelInformDialog] =
    useState(false);
  const { data: travelInformsData, isLoading: isTravelInformsLoading } =
    useGetTravelInformsQuery(user?.colaborador_id);
    const viaticosWithInform = travelInformsData?.map(ti=>ti.viatico_id);
  // const filteredData = viaticosData?.filter((viatico) => {
  //   // Filtro por búsqueda
  //   const terms = removeAccents(search ?? "")
  //     .toLowerCase()
  //     .trim()
  //     .split(/\s+/)
  //     .filter(Boolean);

  //   const matchesSearch =
  //     terms.length === 0 ||
  //     terms.every(
  //       (term) =>
  //         removeAccents(viatico.colaborador_nombre ?? "")
  //           .toLowerCase()
  //           .includes(term) ||
  //         removeAccents(viatico.instalacion_nombre ?? "")
  //           .toLowerCase()
  //           .includes(term) ||
  //         removeAccents(handleDate(viatico.fecha_comision) ?? "")
  //           .toLowerCase()
  //           .includes(term),
  //     );

  //   return matchesSearch;
  // });
  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-xl">Listado de informes de visita</h1>
        <Button
          className="p-6"
          onClick={() => setOpenNewTravelInformDialog(true)}
        >
          Agregar nuevo
        </Button>
      </div>
      {/* <SearchInput onSearch={setSearch} /> */}
      <TravelComissionsTable data={travelInformsData} />
      <NewTravelInformDialog
        open={openNewTravelInformDialog}
        setOpen={setOpenNewTravelInformDialog}
        notToShowViaticos={viaticosWithInform}
      />
      <LoaderModal open={isTravelInformsLoading} message="Cargando informes..." />
    </>
  );
};

export default TravelReportsPage;
