import { useState } from "react";
import { TravelComissionsTable } from "../components/TravelComissionsTable";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import NewTravelInformDialog from "../../report/components/NewReportDialog/NewReportDialog";
import { useGetTravelInformsQuery } from "@/queries/travels/useTravelsQuery";
import { useViaticos } from "@/hooks/useViaticos";
import { LoaderModal } from "@/components/loader";

// export const viaticosData: TravelComissions[] = [
//   {
//     id: "d2d2d4b8-3ef7-49d7-8df0-fef9f65d1f2a",
//     anio: "2026",
//     viatico_id: "VIA-SGN-001-2026",
//     instalacion_id: "1c0d52ef-1a76-4c1d-a6a4-4b95d8b92c8a",
//     instalacion_nombre: "Complejo Deportivo de Suchitepéquez",
//     colaborador_id: "ec6f75a5-94de-4d5e-8e88-4d3fd80a05d3",
//     colaborador_nombre: "Manuel Roblero",
//     fecha_comision: new Date("2026-07-01"),
//     actividades: [
//       {
//         id: "31dfdce7-6d62-4a74-bd65-d7d8b09d16dd",
//         area_id: "9ddc6132-83c7-46b7-b5d7-d98537e41f2f",
//         descripcion: "Reparación de llaves de ducha",
//         estado: "pendiente",
//         fecha_fin: new Date("2026-07-05"),
//       },
//       {
//         id: "a74f8dbd-5eb5-4ec9-9b2f-cf887f661c5f",
//         area_id: "43a4cb08-b5e7-4428-a7ab-3c4577692780",
//         descripcion: "Cambio de luminarias del gimnasio",
//         estado: "en curso",
//         fecha_fin: new Date("2026-07-08"),
//       },
//     ],
//   },
//   {
//     id: "b67a8ef4-2d0f-4608-a46e-f52d48cdb38f",
//     anio: "2026",
//     viatico_id: "VIA-SGN-002-2026",
//     instalacion_id: "ef24b8c4-6c2f-44d8-b4ba-717b35d861cb",
//     instalacion_nombre: "Piscina Olímpica Zona 15",
//     colaborador_id: "d08d33eb-1884-4745-bad2-624cc25fb640",
//     colaborador_nombre: "Ana López",
//     fecha_comision: new Date("2026-07-03"),
//     actividades: [
//       {
//         id: "c47a257d-787f-4f0e-8a0a-bf88f88ef4af",
//         area_id: "df53af29-767d-4d63-9172-f0cb4fb7ef3c",
//         descripcion: "Inspección del sistema de bombeo",
//         estado: "en ejecucion",
//         fecha_fin: new Date("2026-07-10"),
//       },
//       {
//         id: "dfc0cf7f-76b5-4ecf-82bb-c2d91c9b34e4",
//         area_id: "0cb5b8a6-7a88-46fc-b0d8-5b9810a4e17f",
//         descripcion: "Limpieza de filtros principales",
//         estado: "finalizada",
//         fecha_fin: new Date("2026-07-04"),
//       },
//       {
//         id: "6593d6f5-bfca-4cb2-a4ef-b5a39d4f1cb5",
//         area_id: "2f7a56d2-c95e-43fc-bec5-8b2dc953ff58",
//         descripcion: "Revisión de cuarto de máquinas",
//         estado: "finalizada",
//         fecha_fin: new Date("2026-07-02"),
//       },
//     ],
//   },
//   {
//     id: "66f1d98f-25c4-4d42-aaf2-f6a3c02eb7b7",
//     anio: "2026",
//     viatico_id: "VIA-SGN-003-2026",
//     instalacion_id: "fe98125d-d58f-48c0-b087-4b42d9b1984f",
//     instalacion_nombre: "Estadio Nacional Doroteo Guamuch Flores",
//     colaborador_id: "e5c5147d-0e0d-4ebd-97ef-c5e8b42c43f4",
//     colaborador_nombre: "Carlos Méndez",
//     fecha_comision: new Date("2026-07-06"),
//     actividades: [
//       {
//         id: "ef55ef45-6f57-451f-bf1d-c8f1a8e91d5c",
//         area_id: "5c2c9754-86c7-4d0b-bf1b-2c8cb60e7cb7",
//         descripcion: "Pintura de graderíos",
//         estado: "en curso",
//         fecha_fin: new Date("2026-07-15"),
//       },
//     ],
//   },
//   {
//     id: "17c1a097-6156-4638-a95c-63dbe58c59a9",
//     anio: "2026",
//     viatico_id: "VIA-SGN-004-2026",
//     instalacion_id: "8bc6d5d5-d9c7-4b9e-bcc4-c0b9e2f6e88b",
//     instalacion_nombre: "Polideportivo de Quetzaltenango",
//     colaborador_id: "b99c56d2-c25b-41d5-84c7-c44239c6478e",
//     colaborador_nombre: "José Hernández",
//     fecha_comision: new Date("2026-07-08"),
//     actividades: [
//       {
//         id: "d6c0f54d-c85f-497f-b0ef-75d58324a6e4",
//         area_id: "e70cfd7f-ef76-449d-b8d8-4a2a4aafeb77",
//         descripcion: "Cambio de chapas en camerinos",
//         estado: "pendiente",
//         fecha_fin: new Date("2026-07-12"),
//       },
//       {
//         id: "cf82c17d-72e8-4477-8fcb-d44c18843a7d",
//         area_id: "f3d3b4fa-98ab-40a2-9f57-8f12c689f65c",
//         descripcion: "Reparación de puertas metálicas",
//         estado: "finalizada",
//         fecha_fin: new Date("2026-07-14"),
//       },
//     ],
//   },
//   {
//     id: "b4ea66d7-c38d-40a6-ae6f-68e9f32fd8f8",
//     anio: "2026",
//     viatico_id: "VIA-SGN-005-2026",
//     instalacion_id: "9d94875d-b7dc-4ec8-aef9-c2fdbef7a92f",
//     instalacion_nombre: "Complejo Deportivo de Zacapa",
//     colaborador_id: "7d3dc84e-d278-4d60-b7a5-9df0b898f6e3",
//     colaborador_nombre: "María González",
//     fecha_comision: new Date("2026-07-10"),
//     actividades: [
//       {
//         id: "0b59efc0-35b0-42fb-86d4-75d1c3d2b6f4",
//         area_id: "68b7c3dc-0f70-4df5-8e5d-f0a3d8fb2c94",
//         descripcion: "Mantenimiento preventivo de aires acondicionados",
//         estado: "finalizada",
//         fecha_fin: new Date("2026-07-09"),
//       },
//       {
//         id: "f76cf18c-9248-4450-87bb-8b6afdb4bdf8",
//         area_id: "ed0dc1b9-c2f2-4d09-a3b4-f4b71e5c85d5",
//         descripcion: "Revisión del sistema eléctrico",
//         estado: "finalizada",
//         fecha_fin: new Date("2026-07-13"),
//       },
//     ],
//   },
// ];

const TravelReportsPage = () => {
  // const [search, setSearch] = useState("");
  const [openNewTravelInformDialog, setOpenNewTravelInformDialog] = useState(false);
  const {viaticosData, isLoading: isViaticosLoading} = useViaticos();
  const {data: travelInformsData, isLoading: isTravelInformsLoading} = useGetTravelInformsQuery();
  const tableData = travelInformsData?.map(inform => {
    const currentViatico = viaticosData.find(v=>v.correlativo===inform.viatico_id);
    return {
    id: inform.id,
    viatico_id: inform.viatico_id,
    nombre_colaborador: `${inform.nombres} ${inform.apellidos}`,
    fecha_inicio: currentViatico?.fechaInicio,
    fecha_fin: currentViatico?.fechaFin,
    destino: currentViatico?.destino,
    actividades: []
  }})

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
      <Card className="p-10">
        <CardHeader>
          <CardTitle className="text-xl">
            Listado de informe de comision
          </CardTitle>
          <CardAction>
            {/* <Link to="/home/viaticos/informe/new"> */}
              <Button className="p-6" onClick={()=>setOpenNewTravelInformDialog(true)}>Agregar nuevo</Button>
            {/* </Link> */}
          </CardAction>
        </CardHeader>
        <CardContent>
          {/* <SearchInput onSearch={setSearch} /> */}
          <TravelComissionsTable data={tableData} />
        </CardContent>
      </Card>
      <NewTravelInformDialog open={openNewTravelInformDialog} setOpen={setOpenNewTravelInformDialog} />
      <LoaderModal open={isTravelInformsLoading||isViaticosLoading} />
    </>
  );
};

export default TravelReportsPage;
