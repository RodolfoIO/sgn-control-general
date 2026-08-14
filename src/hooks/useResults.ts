import { useIngresosQuery } from "@/queries/useIngresosQuery";
import {
  useManualActivitiesQuery,
  useMejorasActivitiesQuery,
} from "@/queries/useManualActivitiesQuery";
import { useTicketsQuery } from "@/queries/useTicketsQuery";
import { useFacilities } from "./useFacilities";

interface Props {
  year: number;
  cuatrimestre: string;
  region?: string;
}

const regiones = [
  "Metropolitana",
  "Central",
  "Norte",
  "Oriente",
  "Occidente",
  "Suroccidente",
];

export const mesesOrden = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const useResults = ({ year, cuatrimestre, region }: Props) => {
  const { data: manualActivities, isLoading: isManualActivitiesLoading } =
    useManualActivitiesQuery();
  const { data: mejorasActivities, isLoading: isMejorasActivitiesLoading } =
    useMejorasActivitiesQuery();
  const { data: tickets, isLoading: isTicketsLoading } = useTicketsQuery();
  const { data: ingresosData, isLoading: isIngresosDataLoading } =
    useIngresosQuery();
  const { facilitiesData, isLoading: isFacilitiesLoading } = useFacilities();

  const regionFacilities = facilitiesData.filter(
    (i) => i.region.toLowerCase() === region && i.es_activo,
  );

  const filteredTickets = tickets?.filter(
    (ticket) =>
      ticket.anio === year &&
      ticket.cuatrimestre === cuatrimestre &&
      ticket.subgerencia === "Subgerencia de Gestión Nacional",
  );

  const filteredManualActivities = manualActivities?.data.filter(
    (activity) =>
      activity.anio === year && activity.cuatrimestre === cuatrimestre,
  );

  const filteredMejorasActivities = mejorasActivities?.filter(
    (activity) =>
      activity.anio === year && activity.cuatrimestre === cuatrimestre,
  );

  const filteredIngresos = ingresosData?.filter(
    (ingreso) => ingreso.anio === year,
  );

  const resultByRegion = regiones.map((region) => {
    const ticketsInRegion = {
      total:
        filteredTickets?.filter((ticket) => ticket.region === region).length ||
        0,
      done:
        filteredTickets?.filter(
          (ticket) =>
            ticket.region === region &&
            (ticket.estado === "Cerrado" || ticket.estado === "Respondido"),
        ).length || 0,
      inProgress:
        filteredTickets?.filter(
          (ticket) => ticket.region === region && ticket.estado === "Abierto",
        ).length || 0,
    };
    const manualActivitiesInRegion = {
      total:
        filteredManualActivities?.filter(
          (activity) => activity.region === region,
        ).length || 0,
      done:
        filteredManualActivities?.filter(
          (activity) =>
            activity.region === region && activity.estado === "Finalizado",
        ).length || 0,
      inProgress:
        filteredManualActivities?.filter(
          (activity) =>
            activity.region === region && activity.estado !== "Finalizado",
        ).length || 0,
    };
    const mejorasActivitiesInRegion = {
      total:
        filteredMejorasActivities?.filter(
          (activity) => activity.region === region,
        ).length || 0,
      done:
        filteredMejorasActivities?.filter(
          (activity) => activity.region === region,
        ).length || 0,
      inProgress: 0,
    };

    const ingresosPorMes = filteredIngresos
      ?.filter((ingreso) => ingreso.region === region)
      .reduce<Record<string, number>>((acc, ingreso) => {
        acc[ingreso.mes] = (acc[ingreso.mes] || 0) + ingreso.cantidad;
        return acc;
      }, {});

    const ingresosInRegion = mesesOrden
      .filter((mes) => ingresosPorMes?.[mes] !== undefined)
      .map((mes) => {
        return {
          mes,
          cantidad: ingresosPorMes?.[mes] || 0,
        };
      });

    return {
      region,
      tickets: ticketsInRegion,
      manualActivities: manualActivitiesInRegion,
      mejorasActivities: mejorasActivitiesInRegion,
      ingresos: ingresosInRegion,
    };
  });

  const resultByFacility = regionFacilities.map((facility) => {
    const ticketsInFacility = {
      total:
        filteredTickets?.filter(
          (ticket) => ticket.organizacion === facility.nombre_ticket,
        ).length || 0,
      done:
        filteredTickets?.filter(
          (ticket) =>
            ticket.organizacion === facility.nombre_ticket &&
            (ticket.estado === "Cerrado" || ticket.estado === "Respondido"),
        ).length || 0,
      inProgress:
        filteredTickets?.filter(
          (ticket) =>
            ticket.organizacion === facility.nombre_ticket &&
            ticket.estado === "Abierto",
        ).length || 0,
    };
    const manualActivitiesInFacility = {
      total:
        filteredManualActivities?.filter(
          (activity) => activity.supabase_instalacion_id === facility.id,
        ).length || 0,
      done:
        filteredManualActivities?.filter(
          (activity) =>
            activity.supabase_instalacion_id === facility.id &&
            activity.estado === "Finalizado",
        ).length || 0,
      inProgress:
        filteredManualActivities?.filter(
          (activity) =>
            activity.supabase_instalacion_id === facility.id &&
            activity.estado !== "Finalizado",
        ).length || 0,
    };
    const mejorasActivitiesInFacility = {
      total:
        filteredMejorasActivities?.filter(
          (activity) => activity.instalacion_id === facility.id,
        ).length || 0,
      done:
        filteredMejorasActivities?.filter(
          (activity) => activity.instalacion_id === facility.id,
        ).length || 0,
      inProgress: 0,
    };

    const ingresosPorMes = filteredIngresos
      ?.filter(
        (ingreso) => ingreso.instalacion_nombre === facility.nombre_instalacion,
      )
      .reduce<Record<string, number>>((acc, ingreso) => {
        acc[ingreso.mes] = (acc[ingreso.mes] || 0) + ingreso.cantidad;
        return acc;
      }, {});

    const ingresosInFacility = mesesOrden
      .filter((mes) => ingresosPorMes?.[mes] !== undefined)
      .map((mes) => {
        return {
          mes,
          cantidad: ingresosPorMes?.[mes] || 0,
        };
      });
    const manualImages =
      filteredManualActivities
        ?.filter(
          (activity) =>
            activity.instalacion_normalizada === facility.nombre_instalacion &&
            activity.mostrar === "VERDADERO",
        )
        ?.map((a) => a.url_despues_normalizado) || [];

    const mejorasImages =
      filteredMejorasActivities
        ?.filter((activity) => activity.instalacion_id === facility.id)
        ?.map((a) => a.imagen_despues) || [];

    const carouselImages = [...mejorasImages, ...manualImages];

    return {
      region,
      carouselImages,
      instalacion: facility,
      tickets: ticketsInFacility,
      manualActivities: manualActivitiesInFacility,
      mejorasActivities: mejorasActivitiesInFacility,
      ingresos: ingresosInFacility,
    };
  });

  return {
    regiones,
    resultByRegion,
    regionFacilities: regionFacilities.map((i) => i.nombre_instalacion),
    resultByFacility,
    isManualActivitiesLoading,
    isMejorasActivitiesLoading,
    isTicketsLoading,
    isIngresosDataLoading,
    isFacilitiesLoading,
  };
};
